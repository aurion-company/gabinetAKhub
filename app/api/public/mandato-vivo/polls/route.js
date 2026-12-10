import { NextResponse } from 'next/server';
import {
  buildAnonymousVoterHash,
  buildDeviceIpHash,
  checkRateLimit,
  getClientIp
} from '@/lib/rate-limit';
import { INITIAL_PUBLIC_POLLS } from '@/lib/mandato-vivo-data';
import { getPollsWithDeviceStatus } from '@/lib/polls-store';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_polls_get:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Limite de consultas atingido.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const fp = searchParams.get('fp') || '';

    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.publicPoll) {
        const dbPolls = await prisma.publicPoll.findMany({
          where: { active: true },
          include: { votes: { select: { choice: true, voterHash: true } } },
          orderBy: { createdAt: 'desc' }
        });
        if (dbPolls.length > 0) {
          const formatted = dbPolls.map((p) => {
            const vHash = buildAnonymousVoterHash(request, p.id, fp);
            const iHash = buildDeviceIpHash(request, p.id);
            const votesA = p.votes.filter((v) => v.choice === 'A').length;
            const votesB = p.votes.filter((v) => v.choice === 'B').length;
            const existing = p.votes.find((v) => v.voterHash === vHash || v.voterHash === iHash);
            return {
              id: p.id,
              question: p.question,
              optionALabel: p.optionALabel,
              optionBLabel: p.optionBLabel,
              raScope: p.raScope,
              votesA,
              votesB,
              totalVotes: votesA + votesB,
              userChoice: existing?.choice || null,
              locked: Boolean(existing?.choice)
            };
          });
          return NextResponse.json({ success: true, polls: formatted });
        }
      }
    } catch (e) {}

    const voterHashByPollId = {};
    const ipHashByPollId = {};
    for (const poll of INITIAL_PUBLIC_POLLS) {
      voterHashByPollId[poll.id] = buildAnonymousVoterHash(request, poll.id, fp);
      ipHashByPollId[poll.id] = buildDeviceIpHash(request, poll.id);
    }

    const polls = await getPollsWithDeviceStatus(voterHashByPollId, ipHashByPollId);
    return NextResponse.json({ success: true, polls });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao carregar enquetes públicas.' }, { status: 500 });
  }
}
