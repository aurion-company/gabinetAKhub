import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const STORE_PATH = path.join(process.cwd(), '.cache', 'deputado-approvals.json');

const DEFAULT_APPROVALS = [
  {
    id: 'apr-oficio-142',
    category: 'Ofícios',
    code: 'OF-142/2026',
    title: 'Ofício nº 142/2026 — Ampliação de Iluminação LED em Ceilândia Norte',
    ra: 'Ceilândia',
    priority: 'Urgente',
    summary:
      'Solicitação formal à CEB IPes / GDF para troca imediata de luminárias na QNN 14 e vias escolares em Ceilândia Norte.',
    documentPreview:
      'EXMO. SR. DIRETOR-PRESIDENTE DA CEB IPES — Pelo presente ofício, o Deputado Distrital André Kubitschek solicita prioridade máxima na modernização da iluminação LED na QNN 14, Ceilândia Norte, atendendo demanda direta da comunidade.',
    status: 'PENDENTE',
    signedAt: null,
    signedBy: null,
    signatureHash: null,
    createdAt: '2026-12-17T08:00:00.000Z'
  },
  {
    id: 'apr-emenda-058',
    category: 'Emendas',
    code: 'EM-058/2026',
    title: 'Emenda Parlamentar — Reforma da UBS e Praça Esportiva em Taguatinga Norte',
    ra: 'Taguatinga',
    priority: 'Importante',
    summary:
      'Destinação de R$ 450.000,00 via orçamento CLDF para reforma estrutural de consultórios e quadra poliesportiva.',
    documentPreview:
      'INDICAÇÃO ORÇAMENTÁRIA Nº 058/2026 — Autor: Dep. Distrital André Kubitschek. Objeto: Reforma da UBS e revitalização da praça comunitária em Taguatinga Norte. Valor: R$ 450.000,00.',
    status: 'PENDENTE',
    signedAt: null,
    signedBy: null,
    signatureHash: null,
    createdAt: '2026-12-17T08:30:00.000Z'
  },
  {
    id: 'apr-assinador-019',
    category: 'Assinador Digital',
    code: 'REQ-019/2026',
    title: 'Requerimento CLDF — Audiência Pública Primeiro Emprego & Capacitação Tech',
    ra: 'Plano Piloto',
    priority: 'Importante',
    summary:
      'Documento pronto para assinatura eletrônica do Deputado convocando representantes do GDF, SEBRAE e instituições de ensino.',
    documentPreview:
      'REQUERIMENTO Nº 019/2026 (CLDF) — Requer a realização de Audiência Pública no Auditório da Câmara Legislativa do DF sobre políticas de primeiro emprego, juventude e inovação tecnológica.',
    status: 'PENDENTE',
    signedAt: null,
    signedBy: null,
    signatureHash: null,
    createdAt: '2026-12-17T09:15:00.000Z'
  },
  {
    id: 'apr-demanda-301',
    category: 'Demandas',
    code: 'DEM-2026-301',
    title: 'Demanda Comunitária — Recapeamento e Drenagem em Samambaia Sul',
    ra: 'Samambaia',
    priority: 'Urgente',
    summary:
      'Lideranças de Samambaia enviaram fotos de ponto crítico de alagamento próximo à escola classe. Aguardando despacho para NOVACAP.',
    documentPreview:
      'ENCAMINHAMENTO DE DEMANDA CIDADÃ — Protocolo DEM-2026-301 (Samambaia Sul). Autorizar expedição de ofício emergencial à NOVACAP e Administração Regional com cópia para o solicitante via WhatsApp.',
    status: 'PENDENTE',
    signedAt: null,
    signedBy: null,
    signatureHash: null,
    createdAt: '2026-12-17T09:40:00.000Z'
  },
  {
    id: 'apr-emenda-061',
    category: 'Emendas',
    code: 'EM-061/2026',
    title: 'Emenda Comunitária — Segurança & Câmeras Inteligentes no Guará II',
    ra: 'Guará',
    priority: 'Importante',
    summary:
      'Recurso para pontos de videomonitoramento integrado à SSP-DF em áreas de grande circulação na QE 40 e QE 30.',
    documentPreview:
      'INDICAÇÃO ORÇAMENTÁRIA Nº 061/2026 — Autor: Dep. Distrital André Kubitschek. Objeto: Implantação de câmeras de segurança comunitária no Guará II. Valor: R$ 280.000,00.',
    status: 'PENDENTE',
    signedAt: null,
    signedBy: null,
    signatureHash: null,
    createdAt: '2026-12-17T10:10:00.000Z'
  }
];

function readStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
        return parsed.items;
      }
    }
  } catch {}
  writeStore(DEFAULT_APPROVALS);
  return DEFAULT_APPROVALS;
}

function writeStore(items) {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      STORE_PATH,
      JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2),
      'utf8'
    );
  } catch {}
  return items;
}

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  const items = readStore();
  return NextResponse.json({ success: true, items });
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const role = String(session.role || '').toUpperCase();
  if (!['MASTER', 'DEPUTADO', 'POLITICO'].includes(role)) {
    return NextResponse.json(
      { error: 'Apenas o Deputado, Chefe de Gabinete ou Admin Master podem aprovar/assinar.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || '').trim();
    const action = String(body.action || 'APPROVE').toUpperCase(); // 'APPROVE' | 'REJECT' | 'REOPEN'

    if (!id) {
      return NextResponse.json({ error: 'ID do item obrigatório.' }, { status: 400 });
    }

    const items = readStore();
    const nowIso = new Date().toISOString();
    const signer = session.name || session.email || 'André Kubitschek';
    const hash = crypto
      .createHash('sha256')
      .update(`${id}|${signer}|${nowIso}`)
      .digest('hex')
      .slice(0, 16)
      .toUpperCase();

    const next = items.map((item) => {
      if (item.id !== id) return item;
      if (action === 'REOPEN') {
        return { ...item, status: 'PENDENTE', signedAt: null, signedBy: null, signatureHash: null };
      }
      if (action === 'REJECT') {
        return { ...item, status: 'REVISAR', signedAt: nowIso, signedBy: signer, signatureHash: null };
      }
      return {
        ...item,
        status: item.category === 'Assinador Digital' ? 'ASSINADO' : 'APROVADO',
        signedAt: nowIso,
        signedBy: signer,
        signatureHash: `AK-DIG-${hash}`
      };
    });

    writeStore(next);
    const updatedItem = next.find((i) => i.id === id);
    return NextResponse.json({ success: true, item: updatedItem, items: next });
  } catch (err) {
    console.error('[POST /api/deputado/approvals] erro:', err);
    return NextResponse.json({ error: 'Erro ao processar aprovação.' }, { status: 500 });
  }
}
