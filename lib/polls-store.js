import { promises as fs } from 'fs';
import path from 'path';
import { INITIAL_PUBLIC_POLLS } from '@/lib/mandato-vivo-data';

const CACHE_DIR = path.join(process.cwd(), '.cache');
const POLLS_FILE = path.join(CACHE_DIR, 'polls-votes.json');

function buildDefaultPollsState() {
  const tallies = {};
  for (const p of INITIAL_PUBLIC_POLLS) {
    tallies[p.id] = { A: p.votesA, B: p.votesB };
  }
  return {
    tallies,
    votes: {} // key `${pollId}:${hash}` -> { choice, votedAt }
  };
}

async function readPollsFile() {
  try {
    const raw = await fs.readFile(POLLS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = buildDefaultPollsState();
    return {
      tallies: { ...defaults.tallies, ...(parsed.tallies || {}) },
      votes: parsed.votes && typeof parsed.votes === 'object' ? parsed.votes : {}
    };
  } catch {
    const fresh = buildDefaultPollsState();
    await writePollsFile(fresh);
    return fresh;
  }
}

async function writePollsFile(data) {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(POLLS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('[PollsStore] Erro ao gravar cache de votos:', err?.message);
  }
}

export async function getPollsWithDeviceStatus(voterHashByPollId, ipHashByPollId) {
  const state = await readPollsFile();

  return INITIAL_PUBLIC_POLLS.map((poll) => {
    const tally = state.tallies[poll.id] || { A: poll.votesA, B: poll.votesB };
    const vHash = voterHashByPollId[poll.id];
    const iHash = ipHashByPollId[poll.id];
    const existing =
      state.votes[`${poll.id}:${vHash}`] ||
      state.votes[`${poll.id}:${iHash}`] ||
      null;

    return {
      ...poll,
      votesA: tally.A,
      votesB: tally.B,
      totalVotes: tally.A + tally.B,
      userChoice: existing?.choice || null,
      locked: Boolean(existing?.choice)
    };
  });
}

export async function recordSingleDeviceVote({ pollId, choice, voterHash, ipHash }) {
  const basePoll = INITIAL_PUBLIC_POLLS.find((p) => p.id === pollId);
  if (!basePoll) {
    return { notFound: true };
  }

  const state = await readPollsFile();
  const tally = state.tallies[pollId] || { A: basePoll.votesA, B: basePoll.votesB };

  const keyMain = `${pollId}:${voterHash}`;
  const keyIp = `${pollId}:${ipHash}`;
  const existing = state.votes[keyMain] || state.votes[keyIp] || null;

  if (existing) {
    return {
      alreadyVoted: true,
      userChoice: existing.choice,
      votesA: tally.A,
      votesB: tally.B,
      totalVotes: tally.A + tally.B,
      locked: true
    };
  }

  tally[choice] = (tally[choice] || 0) + 1;
  state.tallies[pollId] = tally;
  const voteRecord = { choice, votedAt: new Date().toISOString() };
  state.votes[keyMain] = voteRecord;
  if (ipHash) state.votes[keyIp] = voteRecord;

  await writePollsFile(state);

  return {
    alreadyVoted: false,
    userChoice: choice,
    votesA: tally.A,
    votesB: tally.B,
    totalVotes: tally.A + tally.B,
    locked: true
  };
}
