import logging
from contextlib import asynccontextmanager
import httpx
from fastapi import FastAPI

from app.config import settings
from app.rag_engine import RagEngine
from app.schemas import AskRequest, AskResponse, ChunkItem, DrugDocument
from app.vector_store import HybridVectorStore

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

vector_store = HybridVectorStore()
rag_engine = RagEngine(vector_store)


async def try_pull_drugs_from_backend() -> None:
    """当向量索引为空时尝试从业务后端拉取全部在用药品说明书完成自举。"""
    base = (settings.backend_internal_url or "").strip().rstrip("/")
    if not base:
        return
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                f"{base}/api/internal/drugs/active",
                headers={"X-Internal-Token": settings.internal_sync_token},
            )
            if resp.status_code == 200:
                payload = resp.json()
                raw_list = payload.get("data", payload) if isinstance(payload, dict) else payload
                if isinstance(raw_list, list) and raw_list:
                    docs = [DrugDocument(**item) for item in raw_list]
                    stats = vector_store.sync_all(docs)
                    logger.info("已从业务后端拉取并重建向量索引: %s", stats)
    except Exception as exc:
        logger.info("启动自举拉取后端药品列表跳过（后端可能尚未就绪）: %s", exc)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await try_pull_drugs_from_backend()
    yield


app = FastAPI(
    title="医院药房轻量 RAG 用药咨询 AI 服务",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health")
async def health() -> dict:
    stats = vector_store.stats()
    return {
        "status": "UP",
        "drug_count": stats["drug_count"],
        "chunk_count": stats["chunk_count"],
        "llm_configured": bool((settings.llm_api_key or "").strip()),
        "llm_model": settings.llm_model if (settings.llm_api_key or "").strip() else "local-grounded-rag",
    }


@app.post("/api/rag/index/sync")
async def sync_index(drugs: list[DrugDocument]) -> dict:
    stats = vector_store.sync_all(drugs)
    return {"status": "ok", **stats}


@app.post("/api/rag/index/drug")
async def upsert_drug(drug: DrugDocument) -> dict:
    stats = vector_store.upsert_drug(drug)
    return {"status": "ok", **stats}


@app.delete("/api/rag/index/drug/{drug_id}")
async def delete_drug(drug_id: int) -> dict:
    stats = vector_store.delete_drug(drug_id)
    return {"status": "ok", **stats}


@app.get("/api/rag/chunks/{drug_id}", response_model=list[ChunkItem])
async def get_drug_chunks(drug_id: int) -> list[ChunkItem]:
    if vector_store.stats()["drug_count"] == 0:
        await try_pull_drugs_from_backend()
    return vector_store.get_drug_chunks(drug_id)


@app.post("/api/rag/ask", response_model=AskResponse)
async def ask_question(request: AskRequest) -> AskResponse:
    if vector_store.stats()["drug_count"] == 0:
        await try_pull_drugs_from_backend()
    return await rag_engine.ask(request)
