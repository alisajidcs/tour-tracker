import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthProvider } from '@/features/auth/AuthContext'
import { CitiesPage } from '@/features/cities/pages/CitiesPage'
import { CityDetailPage } from '@/features/cities/pages/CityDetailPage'
import { AttractionDetailPage } from '@/features/cities/pages/AttractionDetailPage'

const AdminPage = lazy(() =>
  import('@/features/admin/pages/AdminPage').then((module) => ({
    default: module.AdminPage,
  })),
)

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-label="Loading admin"
                  className="grid min-h-screen place-items-center text-sm text-stone-500"
                >
                  Loading…
                </div>
              }
            >
              <AdminPage />
            </Suspense>
          }
        />
        <Route element={<AppLayout />}>
          <Route path="/" element={<CitiesPage />} />
          <Route
            path="/cities/:cityId/places/:placeId"
            element={<AttractionDetailPage />}
          />
          <Route path="/cities/:cityId" element={<CityDetailPage />} />
          <Route path="*" element={<CitiesPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
