import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import LandingPage from '@/pages/LandingPage'

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const KanbanPage = lazy(() => import('@/pages/KanbanPage'))
const PedidosCentralPage = lazy(() => import('@/pages/PedidosCentralPage'))
const ClientesCentralPage = lazy(() => import('@/pages/ClientesCentralPage'))
const PortfolioCentralPage = lazy(() => import('@/pages/PortfolioCentralPage'))
const ShopCentralPage = lazy(() => import('@/pages/ShopCentralPage'))
const PedidoBuilderPage = lazy(() => import('@/pages/PedidoBuilderPage'))
const PedidoDetalhe = lazy(() => import('@/pages/PedidoDetalhe'))
const TabelaPrecosPage = lazy(() => import('@/pages/TabelaPrecosPage'))
const CostureirasPage = lazy(() => import('@/pages/CostureirasPage'))
const EstoqueCamisasPage = lazy(() => import('@/pages/EstoqueCamisasPage'))
const AprovacaoPublica = lazy(() => import('@/pages/AprovacaoPublica'))
const RevisaoArtePage = lazy(() => import('@/pages/RevisaoArtePage'))
const WhatsAppPage = lazy(() => import('@/pages/WhatsAppPage'))
const OtimizadorCortePage = lazy(() => import('@/pages/OtimizadorCortePage'))
const FinanceiroPage = lazy(() => import('@/pages/FinanceiroPage'))
const ProspeccaoPage = lazy(() => import('@/pages/ProspeccaoPage'))
const AdminLandingPage = lazy(() => import('@/pages/AdminLandingPage'))
const PortfolioPage = lazy(() => import('@/pages/PortfolioPage'))
const PortfolioProjetoPage = lazy(() => import('@/pages/PortfolioProjetoPage'))
const CatalogoPage = lazy(() => import('@/pages/CatalogoPage'))
const RastreioPage = lazy(() => import('@/pages/RastreioPage'))
const GruposIndexPage = lazy(() => import('@/pages/grupos/GruposIndexPage'))
const GrupoAdminDetalhe = lazy(() => import('@/pages/grupos/GrupoAdminDetalhe'))
const GrupoConfeccaoDetalhe = lazy(() => import('@/pages/grupos/GrupoConfeccaoDetalhe'))
const GrupoPublicoPage = lazy(() => import('@/pages/public/GrupoPublicoPage'))
const ParticipanteEdicaoPage = lazy(() => import('@/pages/public/ParticipanteEdicaoPage'))
const Layout = lazy(() => import('@/components/layout/Layout'))

function PageFallback() {
  return (
    <div className="min-h-screen bg-[#080808] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#FFC400] border-t-transparent animate-spin" />
    </div>
  )
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token)
  return token ? <>{children}</> : <Navigate to="/login" replace />
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { token, isAdmin } = useAuthStore()
  if (!token) return <Navigate to="/login" replace />
  if (!isAdmin()) return <Navigate to="/pedidos" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* ── Rotas Públicas ── */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/inicio" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/aprovar/:token" element={<AprovacaoPublica />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/portfolio/projeto/:id" element={<PortfolioProjetoPage />} />
          <Route path="/catalogo" element={<CatalogoPage isPublic />} />
          <Route path="/rastreio" element={<RastreioPage />} />
          <Route path="/acompanhar" element={<RastreioPage />} />
          <Route path="/grupo/:token" element={<GrupoPublicoPage />} />
          <Route path="/grupo/:token/participante/:tokenEdicao" element={<ParticipanteEdicaoPage />} />

          {/* ── Rotas Privadas (Sistema com Sidebar) ── */}
          <Route
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route path="/app" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <AdminRoute>
                  <DashboardPage />
                </AdminRoute>
              }
            />
            <Route
              path="/kanban"
              element={
                <AdminRoute>
                  <KanbanPage />
                </AdminRoute>
              }
            />
            <Route path="/pedidos" element={<PedidosCentralPage />} />
            <Route path="/pedidos/novo" element={<PedidoBuilderPage />} />
            <Route path="/pedidos/:id" element={<PedidoDetalhe />} />
            <Route path="/pedidos/:id/editar" element={<PedidoBuilderPage />} />
            <Route
              path="/tabela-precos"
              element={
                <AdminRoute>
                  <TabelaPrecosPage />
                </AdminRoute>
              }
            />
            <Route
              path="/costureiras"
              element={
                <AdminRoute>
                  <CostureirasPage />
                </AdminRoute>
              }
            />
            <Route
              path="/estoque"
              element={
                <AdminRoute>
                  <EstoqueCamisasPage />
                </AdminRoute>
              }
            />
            <Route path="/grupos" element={<GruposIndexPage />} />
            <Route path="/grupos/:id" element={<GrupoAdminDetalhe />} />
            <Route path="/grupos/:id/confeccao" element={<GrupoConfeccaoDetalhe />} />
            <Route path="/shop" element={<ShopCentralPage />} />
            <Route path="/revisar-arte" element={<RevisaoArtePage />} />
            <Route
              path="/whatsapp"
              element={
                <AdminRoute>
                  <WhatsAppPage />
                </AdminRoute>
              }
            />
            <Route
              path="/prospeccao"
              element={
                <AdminRoute>
                  <ProspeccaoPage />
                </AdminRoute>
              }
            />
            <Route
              path="/financeiro"
              element={
                <AdminRoute>
                  <FinanceiroPage />
                </AdminRoute>
              }
            />
            <Route
              path="/orcamentos"
              element={
                <AdminRoute>
                  <PedidosCentralPage defaultTab="orcamentos_artes" />
                </AdminRoute>
              }
            />
            <Route
              path="/otimizador-corte"
              element={
                <AdminRoute>
                  <OtimizadorCortePage />
                </AdminRoute>
              }
            />
            <Route
              path="/clientes"
              element={
                <AdminRoute>
                  <ClientesCentralPage />
                </AdminRoute>
              }
            />
            <Route
              path="/confeccoes"
              element={
                <AdminRoute>
                  <ClientesCentralPage defaultTab="confeccoes" />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/shop/produtos"
              element={
                <AdminRoute>
                  <ShopCentralPage defaultTab="produtos" />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/landing-page"
              element={
                <AdminRoute>
                  <AdminLandingPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/portfolio"
              element={
                <AdminRoute>
                  <PortfolioCentralPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/catalogo"
              element={
                <AdminRoute>
                  <PortfolioCentralPage defaultTab="catalogo_comercial" />
                </AdminRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
