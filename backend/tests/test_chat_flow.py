"""Exercise chat persistence without loading embeddings or calling a model."""
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlmodel import SQLModel, create_engine
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
vector_module = types.ModuleType('rag.vector_store')
vector_module.VectorStore = object
with patch.dict(sys.modules, {'rag.vector_store': vector_module}):
    import main
    from rag.engine import RAGEngine
    import database


class FakeStore:
    def similarity_search(self, query, k, document_ids):
        self.scope = document_ids
        if document_ids == []:
            return []
        return [{'id': 'chunk-a', 'content': 'Original evidence', 'score': 0.1,
                 'metadata': {'filename': 'a.pdf', 'file_id': 'a', 'page': 2}}]


class ChatFlowTests(unittest.TestCase):
    def setUp(self):
        self.db_engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
        self.db_patch = patch.object(database, 'engine', self.db_engine)
        self.db_patch.start()
        SQLModel.metadata.create_all(self.db_engine)
        self.store = FakeStore()
        self.engine = RAGEngine.__new__(RAGEngine)
        self.engine.vector_store = self.store
        self.histories = []

        async def stream(**kwargs):
            self.histories.append(kwargs['history'])
            yield 'Answer'

        self.engine.chat_stream = stream
        self.rag_patch = patch.object(main, 'rag_engine', self.engine)
        self.rag_patch.start()
        self.client = TestClient(main.app)
        main._rate_records.clear()

    def tearDown(self):
        self.client.close()
        self.rag_patch.stop()
        self.db_patch.stop()
        self.db_engine.dispose()

    def test_session_continuity_and_saved_sources(self):
        first = self.client.post('/api/chat', json={'message': 'First', 'document_ids': ['a']})
        self.assertEqual(first.status_code, 200)
        session = first.headers['X-Session-Id']
        message = first.headers['X-Message-Id']
        self.assertEqual(self.store.scope, ['a'])
        sources = self.client.get(f'/api/chat/{message}/references').json()['sources']
        self.assertEqual(sources[0]['snippet'], 'Original evidence')
        self.assertEqual(sources[0]['page'], '2')
        second = self.client.post('/api/chat', json={'message': 'Follow up', 'session_id': session})
        self.assertEqual(second.headers['X-Session-Id'], session)
        self.assertEqual([m['content'] for m in self.histories[-1]], ['First', 'Answer'])
        history = self.client.get(f'/api/conversations/{session}').json()['messages']
        saved = next(m for m in history if m['id'] == message)
        self.assertEqual(saved['sources'], sources)
        self.assertEqual(len(self.client.get('/api/conversations').json()['conversations']), 1)

    def test_empty_selection_has_no_sources(self):
        response = self.client.post('/api/chat', json={'message': 'Question', 'document_ids': []})
        message = response.headers['X-Message-Id']
        self.assertEqual(self.store.scope, [])
        self.assertEqual(self.client.get(f'/api/chat/{message}/references').json()['sources'], [])

    def test_references_do_not_run_another_search(self):
        with patch.object(self.store, 'similarity_search', side_effect=AssertionError('Unexpected search')):
            self.assertEqual(self.client.get('/api/chat/old-message/references?q=anything').json()['sources'], [])

    def test_general_mode_does_not_search_documents(self):
        with patch.object(self.store, 'similarity_search', side_effect=AssertionError('Unexpected search')):
            response = self.client.post('/api/chat', json={'message': 'Hello', 'mode': 'general'})
            self.assertEqual(response.status_code, 200)
            message = response.headers['X-Message-Id']
            self.assertEqual(self.client.get(f'/api/chat/{message}/references').json()['sources'], [])


if __name__ == '__main__':
    unittest.main()
