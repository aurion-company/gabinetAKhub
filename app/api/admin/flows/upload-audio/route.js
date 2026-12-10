import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import { saveUploadedMedia } from '@/lib/media-upload';

const ALLOWED_AUDIO_EXTS = ['.mp3', '.ogg', '.wav', '.m4a', '.opus', '.webm'];

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  if (!requireRole(session, ['MASTER'])) {
    return NextResponse.json(
      { error: 'Acesso restrito ao perfil Admin Master.' },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') || formData.get('file');
    if (!audioFile || typeof audioFile !== 'object' || !audioFile.size) {
      return NextResponse.json({ error: 'Selecione um arquivo de áudio (.mp3, .ogg ou .wav).' }, { status: 400 });
    }

    const originalName = String(audioFile.name || '').toLowerCase();
    const mime = String(audioFile.type || '').toLowerCase();
    const hasValidExt = ALLOWED_AUDIO_EXTS.some((ext) => originalName.endsWith(ext));
    const hasValidMime = mime.startsWith('audio/') || mime === 'application/ogg' || mime === 'video/webm';

    if (!hasValidExt && !hasValidMime) {
      return NextResponse.json(
        { error: 'Formato inválido. Envie arquivos de áudio .mp3, .ogg ou .wav.' },
        { status: 400 }
      );
    }

    const saved = await saveUploadedMedia({
      file: audioFile,
      folder: 'audios',
      maxBytes: 15 * 1024 * 1024
    });

    return NextResponse.json(
      {
        success: true,
        url: saved.url,
        filename: audioFile.name || 'audio-andre.ogg',
        storage: saved.storage,
        size: saved.size
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/admin/flows/upload-audio] erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao fazer upload do áudio.' },
      { status: 500 }
    );
  }
}
