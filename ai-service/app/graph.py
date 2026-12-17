
from typing import TypedDict

from groq import Groq
from langgraph.graph import StateGraph, END

from .config import GROQ_API_KEY, GROQ_MODEL
from .retrieval import retrieve


class State(TypedDict):
    question: str
    context: list
    answer: str
    route: str


def route_node(state: State):
    question = state["question"].lower()

    route = (
        "incident_support"
        if any(
            word in question
            for word in ["incident", "ticket", "report", "outage"]
        )
        else "knowledge_support"
    )

    return {"route": route}


def retrieve_node(state: State):
    context = retrieve(state["question"], 5)
    return {"context": context}


def answer_node(state: State):
    if not GROQ_API_KEY:
        return {
            "answer": (
                "The AI service is not configured. "
                "Set GROQ_API_KEY in ai-service/.env "
                "and restart FastAPI."
            )
        }

    sources = state["context"]

    if not sources:
        return {
            "answer": (
                "I could not find relevant approved material in the "
                "connected knowledge base. I won't invent internal "
                "procedures. Please add or approve the relevant runbook, "
                "or contact your IT support team."
            )
        }

    context = "\n\n".join(
        f"Source: {source['title']} ({source['filename']})\n"
        f"{source['text']}"
        for source in sources
    )

    client = Groq(api_key=GROQ_API_KEY)

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        temperature=0.2,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are Northstar, an enterprise IT support copilot. "
                    "Answer only from the supplied approved knowledge context. "
                    "If it does not contain the answer, say so and recommend "
                    "escalation. Do not ask for passwords, MFA codes, "
                    "recovery keys or secrets. Never claim to have performed "
                    "an action. Provide clear numbered troubleshooting steps "
                    "and mention source titles."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Question: {state['question']}\n\n"
                    f"Approved knowledge context:\n{context}"
                ),
            },
        ],
    )

    answer = response.choices[0].message.content

    return {"answer": answer or "No answer generated."}


# Build the LangGraph workflow
graph_builder = StateGraph(State)

graph_builder.add_node("router_node", route_node)
graph_builder.add_node("retrieve_node", retrieve_node)
graph_builder.add_node("answer_node", answer_node)

graph_builder.set_entry_point("router_node")

graph_builder.add_edge("router_node", "retrieve_node")
graph_builder.add_edge("retrieve_node", "answer_node")
graph_builder.add_edge("answer_node", END)

support_graph = graph_builder.compile()


def run_support(question: str):
    initial_state = {
        "question": question,
        "context": [],
        "answer": "",
        "route": "",
    }

    return support_graph.invoke(initial_state)
