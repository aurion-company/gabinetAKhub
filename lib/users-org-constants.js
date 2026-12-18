export const SYSTEM_MODULES = [
  { id: 'dashboard_deputado', label: 'Dashboard Executivo do Deputado' },
  { id: 'plenario_ao_vivo', label: 'Plenário ao Vivo (CLDF)' },
  { id: 'radar_df', label: 'Radar DF & RAs (Manhã + Vídeos 24h)' },
  { id: 'agenda_ak', label: 'Agenda do AK (Edição)' },
  { id: 'demandas', label: 'Demandas Cidadãs' },
  { id: 'cadastros', label: 'Cadastros & Base' },
  { id: 'whatsapp', label: 'Central WhatsApp' },
  { id: 'geomapeamento', label: 'Geomapeamento' },
  { id: 'oficios', label: 'Ofícios & Documentos' },
  { id: 'relatorios', label: 'Relatórios & BI' },
  { id: 'gestor_portal', label: 'Gestor do Portal (CMS)' },
  { id: 'chat_ia_portal', label: 'Chat IA do Portal' },
  { id: 'construtor_fluxos', label: 'Construtor de Fluxos' },
  { id: 'usuarios', label: 'Gestão de Usuários' },
  { id: 'prioridade_ra', label: 'Prioridade Territorial (RAs)' },
  { id: 'config_sistema', label: 'Configurações Dev & Sistema' }
];

export const ROLE_PRESETS = {
  MASTER: {
    label: 'Admin Master (Dev)',
    color: '#FFD600',
    level: 0,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => [m.id, { ver: true, criar: true, editar: true, excluir: true }])
    ),
    advanced: { exportDatabase: true, financialConfig: true, devSystemConfig: true }
  },
  DEPUTADO: {
    label: 'Deputado (Visão Executiva / BI)',
    color: '#0052CC',
    level: 0,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        if (m.id === 'agenda_ak') {
          return [m.id, { ver: true, criar: true, editar: true, excluir: true }];
        }
        const canView = [
          'dashboard_deputado',
          'plenario_ao_vivo',
          'radar_df',
          'relatorios',
          'geomapeamento',
          'demandas',
          'cadastros'
        ].includes(m.id);
        return [m.id, { ver: canView, criar: false, editar: false, excluir: false }];
      })
    ),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  },
  POLITICO: {
    label: 'Chefe de Gabinete',
    color: '#2B7DE9',
    level: 1,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        const isDevModule = ['config_sistema', 'construtor_fluxos', 'prioridade_ra'].includes(m.id);
        return [
          m.id,
          {
            ver: !isDevModule,
            criar: !isDevModule,
            editar: !isDevModule,
            excluir: !isDevModule
          }
        ];
      })
    ),
    advanced: { exportDatabase: true, financialConfig: true, devSystemConfig: false }
  },
  RECEPCAO: {
    label: 'Recepção / Agenda do AK',
    color: '#059669',
    level: 2,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        if (m.id === 'agenda_ak') {
          return [m.id, { ver: true, criar: true, editar: true, excluir: true }];
        }
        const canView = ['radar_df', 'plenario_ao_vivo', 'demandas', 'whatsapp'].includes(m.id);
        return [m.id, { ver: canView, criar: m.id === 'whatsapp', editar: false, excluir: false }];
      })
    ),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  },
  COORDENADOR: {
    label: 'Coordenador',
    color: '#0A224E',
    level: 2,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        if (['agenda_ak', 'radar_df', 'plenario_ao_vivo'].includes(m.id)) {
          return [m.id, { ver: true, criar: false, editar: false, excluir: false }];
        }
        return [
          m.id,
          {
            ver: !['construtor_fluxos', 'usuarios', 'config_sistema', 'prioridade_ra', 'dashboard_deputado'].includes(m.id),
            criar: ['demandas', 'cadastros', 'whatsapp', 'oficios', 'gestor_portal'].includes(m.id),
            editar: ['demandas', 'cadastros', 'whatsapp', 'oficios', 'gestor_portal'].includes(m.id),
            excluir: false
          }
        ];
      })
    ),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  },
  ASSESSOR: {
    label: 'Assessor',
    color: '#06B6D4',
    level: 3,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        if (['agenda_ak', 'radar_df', 'plenario_ao_vivo'].includes(m.id)) {
          return [m.id, { ver: true, criar: false, editar: false, excluir: false }];
        }
        return [
          m.id,
          {
            ver: ['demandas', 'cadastros', 'whatsapp', 'geomapeamento', 'oficios'].includes(m.id),
            criar: ['demandas', 'cadastros', 'whatsapp'].includes(m.id),
            editar: ['demandas', 'cadastros'].includes(m.id),
            excluir: false
          }
        ];
      })
    ),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  },
  OPERADOR: {
    label: 'Operador / Atendimento',
    color: '#10B981',
    level: 4,
    permissions: Object.fromEntries(
      SYSTEM_MODULES.map((m) => {
        if (['agenda_ak', 'radar_df'].includes(m.id)) {
          return [m.id, { ver: true, criar: false, editar: false, excluir: false }];
        }
        return [
          m.id,
          {
            ver: ['demandas', 'whatsapp'].includes(m.id),
            criar: ['demandas'].includes(m.id),
            editar: false,
            excluir: false
          }
        ];
      })
    ),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  }
};
