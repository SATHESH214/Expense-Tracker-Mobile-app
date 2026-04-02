from pymongo import AsyncMongoClient
from app.core.config import settings

client: AsyncMongoClient | None = None


def get_client() -> AsyncMongoClient:
    global client
    if client is None:
        client = AsyncMongoClient(settings.MONGODB_URL)
    return client


def get_database():
    return get_client()[settings.MONGODB_DB_NAME]


async def close_mongo_connection():
    global client
    if client is not None:
        await client.close()
        client = None