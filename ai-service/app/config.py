from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """AI RAG 服务配置项，支持通过环境变量注入外部 OpenAI 兼容大模型。"""

    llm_base_url: str = "https://api.openai.com/v1"
    llm_api_key: str = ""
    llm_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 25.0
    backend_internal_url: str = "http://backend:8080"
    internal_sync_token: str = "pharmacy-internal-sync-token"
    retrieval_top_k: int = 6
    min_relevance_score: float = 0.14

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


settings = Settings()
