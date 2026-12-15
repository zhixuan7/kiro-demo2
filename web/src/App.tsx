import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PresenterPage } from './pages/PresenterPage';
import { VotePage } from './pages/VotePage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<VotePage />} />
        <Route path="/present" element={<PresenterPage />} />
        <Route path="*" element={<VotePage />} />
      </Routes>
    </BrowserRouter>
  );
}
