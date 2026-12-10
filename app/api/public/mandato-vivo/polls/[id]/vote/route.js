import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildAnonymousVoterHash,
  buildDeviceIpHash,
  checkRateLimit,
  getClientIp
} from '@/lib/rate-limit';
import { recordSingleDeviceVote } from '@/lib/polls-store';

const VoteBodySchema = z.object({
  choice: z.enum(['A', 'B']),
  ra: z.string().trim().max(80).optional(),
  fp: z.string().trim().max(128).optional()
});

export async function POST(request, { params }) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_poll_vote:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde um instante.' }, { status: 429 });
    }

    const pollId = (params?.id || '').trim();
    const body = await request.json();
    const parsed = VoteBodySchema.safeParse(body);
    if (!pollId || !parsed.success) {
      return NextResponse.json({ error: 'Opção de voto inválida.' }, { status: 400 });
    }

    const { choice, ra, fp } = parsed.data;
    const voterHash = buildAnonymousVoterHash(request, pollId, fp || '');
    const ipHash = buildDeviceIpHash(request, pollId);

    // 1. Tenta persistir no PostgreSQL com trava rígida de voto único (sem sobrescrever)
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.publicPollVote) {
        const dbPoll = await prisma.publicPoll.findUnique({ where: { id: pollId } });
        if (dbPoll) {
          const existing = await prisma.publicPollVote.findFirst({
            where: {
              pollId,
              OR: [{ voterHash }, { voterHash: ipHash }]
            }
          });

          const allVotesBefore = await prisma.publicPollVote.findMany({
            where: { pollId },
            select: { choice: true }
          });

          if (existing) {
            const votesA = allVotesBefore.filter((v) => v.choice === 'A').length;
            const votesB = allVotesBefore.filter((v) => v.choice === 'B').length;
            return NextResponse.json(
              {
                success: false,
                alreadyVoted: true,
                error: 'Este dispositivo já registrou seu voto nesta consulta.',
                pollId,
                userChoice: existing.choice,
                votesA,
                votesB,
                totalVotes: votesA + votesB,
                locked: true
              },
              { status: 409 }
            );
          }

          await prisma.publicPollVote.create({
            data: { pollId, choice, ra: ra || null, voterHash }
          });

          const allVotes = await prisma.publicPollVote.findMany({
            where: { pollId },
            select: { choice: true }
          });
          const votesA = allVotes.filter((v) => v.choice === 'A').length;
          const votesB = allVotes.filter((v) => v.choice === 'B').length;
          return NextResponse.json({
            success: true,
            pollId,
            userChoice: choice,
            votesA,
            votesB,
            totalVotes: votesA + votesB,
            locked: true
          });
        }
      }
    } catch (e) {}

    // 2. Persistência local em disco (.cache/polls-votes.json) com trava definitiva de voto único
    const result = await recordSingleDeviceVote({ pollId, choice, voterHash, ipHash });
    if (result.notFound) {
      return NextResponse.json({ error: 'Enquete não encontrada.' }, { status: 404 });
    }

    if (result.alreadyVoted) {
      return NextResponse.json(
        {
          success: false,
          alreadyVoted: true,
          error: 'Este dispositivo já registrou seu voto nesta consulta.',
          pollId,
          userChoice: result.userChoice,
          votesA: result.votesA,
          votesB: result.votesB,
          totalVotes: result.totalVotes,
          locked: true
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      pollId,
      userChoice: result.userChoice,
      votesA: result.votesA,
      votesB: result.votesB,
      totalVotes: result.totalVotes,
      locked: true
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao registrar participação na consulta pública.' }, { status: 500 });
  }
}
