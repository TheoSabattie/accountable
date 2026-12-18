import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router';
import { queryClient } from './lib/api';
import { AppShell } from './components/AppShell';
import { ToastProvider } from './components/Toast';
import { FormsProvider } from './forms/FormsProvider';
import { Dashboard } from './pages/Dashboard';
import { Pipeline } from './pages/Pipeline';
import { Deals } from './pages/Deals';
import { Contacts } from './pages/Contacts';
import { Organizations } from './pages/Organizations';
import { DealPage } from './pages/DealPage';
import { ContactPage } from './pages/ContactPage';
import { OrganizationPage } from './pages/OrganizationPage';
import { NotFound } from './pages/NotFound';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <FormsProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="pipeline" element={<Pipeline />} />
                <Route path="deals" element={<Deals />} />
                <Route path="deals/:id" element={<DealPage />} />
                <Route path="contacts" element={<Contacts />} />
                <Route path="contacts/:id" element={<ContactPage />} />
                <Route path="organizations" element={<Organizations />} />
                <Route path="organizations/:id" element={<OrganizationPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </FormsProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
