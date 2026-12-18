import fs from 'fs';
import path from 'path';
import { SYSTEM_MODULES, ROLE_PRESETS } from '@/lib/users-org-constants';

export { SYSTEM_MODULES, ROLE_PRESETS };

const STORE_PATH = path.join(process.cwd(), '.cache', 'users-org.json');
const CURRENT_SCHEMA_VERSION = 4;

function clonePermissions(roleKey) {
  const preset = ROLE_PRESETS[roleKey] || ROLE_PRESETS.ASSESSOR;
  return JSON.parse(JSON.stringify(preset.permissions));
}

const DEFAULT_DATA = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  users: [
    {
      id: 'usr_master',
      nome: 'Bruno Machado',
      email: 'aurioncompany@gmail.com',
      telefone: '(61) 99300-1417',
      setor: 'Admin Master / Desenvolvedor',
      role: 'MASTER',
      avatarUrl: '',
      criadoEm: '10/08/2026',
      ativo: true,
      parentId: null,
      position: { x: 240, y: 30 },
      permissions: clonePermissions('MASTER'),
      advanced: { exportDatabase: true, financialConfig: true, devSystemConfig: true }
    },
    {
      id: 'usr_deputado',
      nome: 'André Kubitschek',
      email: 'andre@gabineteak.com.br',
      telefone: '(61) 99953-1555',
      setor: 'Deputado Distrital — Gráficos & BI',
      role: 'DEPUTADO',
      avatarUrl: '/assets/ak/ak-avatar.png',
      criadoEm: '10/08/2026',
      ativo: true,
      parentId: null,
      position: { x: 540, y: 30 },
      permissions: clonePermissions('DEPUTADO'),
      advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
    },
    {
      id: 'usr_chefe',
      nome: 'Fabiana',
      email: 'fabiana@gabineteak.com.br',
      telefone: '(61) 99953-1555',
      setor: 'Chefia de Gabinete',
      role: 'POLITICO',
      avatarUrl: '',
      criadoEm: '11/08/2026',
      ativo: true,
      parentId: 'usr_master',
      position: { x: 390, y: 225 },
      permissions: clonePermissions('POLITICO'),
      advanced: { exportDatabase: true, financialConfig: true, devSystemConfig: false }
    },
    {
      id: 'usr_recepcao_bruna',
      nome: 'Bruna',
      email: 'bruna@gabineteak.com.br',
      telefone: '(61) 99953-1555',
      setor: 'Recepção / Agenda do AK',
      role: 'RECEPCAO',
      avatarUrl: '',
      criadoEm: '11/08/2026',
      ativo: true,
      parentId: 'usr_chefe',
      position: { x: 390, y: 420 },
      permissions: clonePermissions('RECEPCAO'),
      advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
    },
    {
      id: 'usr_coord_com',
      nome: 'Ana Comunicação',
      email: 'ana@gabineteak.com.br',
      telefone: '(61) 98888-1111',
      setor: 'Comunicação & Digital',
      role: 'COORDENADOR',
      avatarUrl: '',
      criadoEm: '12/08/2026',
      ativo: true,
      parentId: 'usr_chefe',
      position: { x: 140, y: 420 },
      permissions: clonePermissions('COORDENADOR'),
      advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
    },
    {
      id: 'usr_coord_dem',
      nome: 'Carlos Demandas',
      email: 'carlos@gabineteak.com.br',
      telefone: '(61) 98888-3333',
      setor: 'Articulação & RAs',
      role: 'COORDENADOR',
      avatarUrl: '',
      criadoEm: '13/08/2026',
      ativo: true,
      parentId: 'usr_chefe',
      position: { x: 640, y: 420 },
      permissions: clonePermissions('COORDENADOR'),
      advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
    },
    {
      id: 'usr_op_atend',
      nome: 'João Atendimento',
      email: 'joao@gabineteak.com.br',
      telefone: '(61) 97777-2222',
      setor: 'Atendimento / WhatsApp',
      role: 'OPERADOR',
      avatarUrl: '',
      criadoEm: '14/08/2026',
      ativo: true,
      parentId: 'usr_coord_dem',
      position: { x: 640, y: 615 },
      permissions: clonePermissions('OPERADOR'),
      advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
    }
  ],
  updatedAt: new Date().toISOString()
};

export function readUsersOrgStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (
        parsed &&
        parsed.schemaVersion === CURRENT_SCHEMA_VERSION &&
        Array.isArray(parsed.users) &&
        parsed.users.length > 0
      ) {
        return parsed;
      }
    }
  } catch {}

  writeUsersOrgStore(DEFAULT_DATA);
  return DEFAULT_DATA;
}

export function writeUsersOrgStore(data) {
  const payload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    users: Array.isArray(data?.users) ? data.users : DEFAULT_DATA.users,
    updatedAt: new Date().toISOString()
  };
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.warn('[users-org-store] erro ao salvar:', err?.message);
  }
  return payload;
}
