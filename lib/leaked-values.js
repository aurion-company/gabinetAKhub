/**
 * SHA-256 de valores que já ficaram públicos no histórico do repositório.
 * Guardamos só o hash: o sistema recusa esses valores sem voltar a publicá-los.
 */
export const LEAKED_JWT_SECRET_HASHES = [
  '0b2cc3bd917375833712bd21fd5d9c0fe2bae7a61dcc34cc0a4f4746fc8749ba',
  'ae7a81d7adbe91b80d849e3ae7d131329090afb71574f187c8d3614277746c95',
  'c0377e836735c2fdadc1421aff42b4af3cba5741d96fec8ecb050df1db59764e',
  'ca029a323e3ed8247c95b5f4fded8c93dc96c15219308565d02791df5b0047cd',
  'f445213fe665939bf33b3dfd11e5aa61d9f458eba945f3d8d192ea83c93f5a90'
];

// Hash da senha em minúsculas, para recusar também variações de maiúsculas.
export const LEAKED_PASSWORD_HASHES = [
  '10564d866b85202e7d16a37ea4bf524a24cb41bf44b5d13bbf12bcf85fada0a1',
  '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
  '2c70dfbc967bd610fc7fbc6dfef0708a99d6be1fc44be3dffa47f0dde132442b',
  '30341edb4d13afd0ca8f08dffc0eff21590e645b8624e7afff163b8f7a57937f',
  '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
  '6f618dfdb59dab6a2013fe4e573e6e0d495f9e274cf9e42fa30e67dfecbab8fa',
  '890fbb06afe2d298dd93cb6c56b6d779f45f644e06a93bdfbf5f2c017cb4d404',
  '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92',
  '9103f7f655849cec2f9ef9fa9c32b0cfc76a62c19c2b3a067aec43ecca914071',
  'cf7198f76cea32d73f131712efbdeceefe9020ec7922db6df27a73dad6a36a3d',
  'edc6e9fd91117fcccdd0612fd64ef7e754b3cf20349b9fc2da693f6ed82544a2',
  'ef797c8118f02dfb649607dd5d3f8c7623048c9c063d532cc95c5ed7a898a64f'
];
