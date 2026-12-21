import { BrowserRouter, Routes, Route } from "react-router-dom";
import { I18nProvider } from "./i18n";
import { ThemeProvider } from "./theme/ThemeProvider";
import Navbar from "./components/Navbar";
import SearchPage from "./pages/SearchPage";
import ResultPage from "./pages/ResultPage";
import EcosystemsListPage from "./pages/EcosystemsListPage";
import EcosystemDetailPage from "./pages/EcosystemDetailPage";
import AutoEcosystemsPage from "./pages/AutoEcosystemsPage";
import AutoEcosystemDetailPage from "./pages/AutoEcosystemDetailPage";
import RepoProfilePage from "./pages/RepoProfilePage";
import CollectionsPage from "./pages/CollectionsPage";
import ComparePage from "./pages/ComparePage";
import ExplorerPage from "./pages/ExplorerPage";
import styles from "./App.module.css";

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter>
          <div className={styles.shell}>
            <Navbar />
            <main className={styles.main}>
              <Routes>
                <Route path="/" element={<SearchPage />} />
                <Route path="/result" element={<ResultPage />} />
                <Route path="/r/:owner/:repo" element={<RepoProfilePage />} />
                <Route path="/ecosystems" element={<EcosystemsListPage />} />
                <Route path="/ecosystem/:name" element={<EcosystemDetailPage />} />
                <Route path="/ecosystems/auto" element={<AutoEcosystemsPage />} />
                <Route path="/ecosystem/auto/:id" element={<AutoEcosystemDetailPage />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/explorer" element={<ExplorerPage />} />
              </Routes>
            </main>
            <footer className={styles.footer}>
              <a
                href="https://beian.miit.gov.cn/"
                target="_blank"
                rel="noopener noreferrer"
              >
                粤ICP备2026081993号
              </a>
            </footer>
          </div>
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  );
}
