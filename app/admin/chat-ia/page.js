import { redirect } from 'next/navigation';
import { getSession, requireRole } from '@/lib/auth';
import AdminChatIAPortal from '@/components/modules/AdminChatIAPortal';

export const dynamic = 'force-dynamic';

export default function AdminChatIAPage() {
  const session = getSession();
  if (!session) {
    redirect('/acessar?error=auth_required');
  }
  if (!requireRole(session, ['MASTER', 'POLITICO'])) {
    redirect('/painel?error=forbidden');
  }

  return (
    <div style={{ minHeight: '100vh', background: '#020617', color: '#F8FAFC', padding: '1.5rem 2rem' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ marginBottom: '1rem' }}>
          <a
            href="/painel?page=chat_ia_portal"
            style={{ color: '#93C5FD', fontSize: '0.84rem', fontWeight: 600, textDecoration: 'none' }}
          >
            ← Voltar para o Painel do Gabinete
          </a>
        </div>
        <AdminChatIAPortal />
      </div>
    </div>
  );
}
