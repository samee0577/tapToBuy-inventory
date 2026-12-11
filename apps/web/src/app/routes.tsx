import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';

import { AppShell } from '@/components/app-shell';
import { RequireAdmin, RequireAuth, ScrollToTop } from '@/components/route-guards';
import { AppearancePage, LoginPage, MePage, NotFoundPage } from '@/features/account';
import { ActivityPage } from '@/features/activity';
import { CategoriesPage, HomePage, MorePage, StaffPage } from '@/features/owner';
import { EditProductPage, NewProductPage, PricesPage } from '@/features/product-forms';
import { ProductPage, ProductsPage } from '@/features/products';
import { SaleReviewPage, SellPage } from '@/features/sell';
import { CountPage, ReceivePage } from '@/features/stock-actions';
import { useAuth } from '@/hooks/use-auth';

/**
 * The route table.
 *
 * `/login` sits outside the signed-in layout because the Google callback lands
 * there. Everything else goes through one pathless route that supplies the guard
 * and the shell, so a new screen cannot forget either.
 *
 * Owner-only routes are wrapped in `RequireAdmin`. That is presentation only: the
 * server refuses the same requests from staff whatever this bundle does.
 */
function OwnerOnly({ children }: { children: ReactNode }) {
  return <RequireAdmin>{children}</RequireAdmin>;
}

/** The owner lands on Home; staff land on Sell, which is their whole job. */
function Landing() {
  const { isAdmin } = useAuth();
  return isAdmin ? <HomePage /> : <Navigate to="/sell" replace />;
}

export function AppRoutes() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          element={
            <RequireAuth>
              <AppShell>
                <Outlet />
              </AppShell>
            </RequireAuth>
          }
        >
          <Route path="/" element={<Landing />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/sell/review" element={<SaleReviewPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route
            path="/products/new"
            element={
              <OwnerOnly>
                <NewProductPage />
              </OwnerOnly>
            }
          />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/products/:id/receive" element={<ReceivePage />} />
          <Route
            path="/products/:id/count"
            element={
              <OwnerOnly>
                <CountPage />
              </OwnerOnly>
            }
          />
          <Route
            path="/products/:id/prices"
            element={
              <OwnerOnly>
                <PricesPage />
              </OwnerOnly>
            }
          />
          <Route
            path="/products/:id/edit"
            element={
              <OwnerOnly>
                <EditProductPage />
              </OwnerOnly>
            }
          />
          <Route path="/activity" element={<ActivityPage />} />
          <Route
            path="/more"
            element={
              <OwnerOnly>
                <MorePage />
              </OwnerOnly>
            }
          />
          <Route
            path="/more/categories"
            element={
              <OwnerOnly>
                <CategoriesPage />
              </OwnerOnly>
            }
          />
          <Route
            path="/more/staff"
            element={
              <OwnerOnly>
                <StaffPage />
              </OwnerOnly>
            }
          />
          <Route
            path="/more/appearance"
            element={
              <OwnerOnly>
                <AppearancePage />
              </OwnerOnly>
            }
          />
          <Route path="/me" element={<MePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
