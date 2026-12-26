// Perfis da equipe. O token do cidadão (CIDADAO) usa a mesma assinatura e não pode abrir o painel.
export const STAFF_ROLES = ['MASTER', 'DEPUTADO', 'POLITICO', 'RECEPCAO', 'COORDENADOR', 'ASSESSOR', 'OPERADOR'];

export const MASTER_EMAIL = (process.env.MASTER_EMAIL || 'aurioncompany@gmail.com').trim().toLowerCase();
