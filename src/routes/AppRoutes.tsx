import { Route, Routes } from "react-router";
import { HomePage } from "../pages/home/HomePage";

function PlaceholderPage({ title }: { title: string }) {
  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/signup" element={<PlaceholderPage title="회원가입" />} />
      <Route path="/login" element={<PlaceholderPage title="로그인" />} />
      <Route path="/care" element={<PlaceholderPage title="돌봄" />} />
      <Route path="/records" element={<PlaceholderPage title="기록" />} />
      <Route path="/mypage" element={<PlaceholderPage title="마이페이지" />} />
    </Routes>
  );
}
