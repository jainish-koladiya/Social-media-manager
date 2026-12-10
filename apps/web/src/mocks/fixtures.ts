import type {
  Brand,
  GeneratedPost,
  Idea,
  PostBody,
  PostReview,
  RunStatus,
  SessionUser,
  Source,
  WorkspaceSummary,
} from '@acs/contracts';
import type { Platform } from '@acs/platform-rules';

/**
 * Dummy data for UI-only mode (NEXT_PUBLIC_MOCK_API=true). Companies,
 * numbers and URLs here are illustrative and not real research.
 */

export const MOCK_USER: SessionUser = {
  id: '0193f0a0-0000-7000-8000-0000000000a1',
  email: 'jainish@example.com',
  name: 'Jainish Koladiya',
  emailVerified: true,
};

export const MOCK_WORKSPACE: WorkspaceSummary = {
  id: '0193f0a0-0000-7000-8000-0000000000b1',
  name: 'Obsio Solutions',
  slug: 'obsio-solutions-k3f9q2',
  role: 'owner',
  plan: 'pro',
  creditBalance: 286,
};

export const MOCK_BRANDS: Brand[] = [
  {
    id: '0193f0a0-0000-7000-8000-0000000000c1',
    workspaceId: MOCK_WORKSPACE.id,
    name: 'Obsio Solutions',
    voice: 'Practical and calm. Explains technology in plain words, no hype.',
    audience: 'Founders and operations leads at growing companies',
    website: 'https://example.com',
    colors: { primary: '#000000', secondary: '#4976F4' },
    bannedPhrases: ['game-changer', 'synergy'],
  },
];

export interface MockIdea {
  idea: Idea;
  runId: string;
  status: RunStatus;
  error: string | null;
  summary: string | null;
  sources: Source[];
  posts: GeneratedPost[];
  /** For runs that progress in the mock (ms since epoch). */
  startedAt?: number;
}

const ALL: Platform[] = ['linkedin', 'instagram', 'x', 'facebook', 'threads', 'reddit'];

let counter = 0;
function id(prefix: string): string {
  counter += 1;
  return `0193f0a0-0000-7000-8000-${prefix}${String(counter).padStart(12 - prefix.length, '0')}`;
}

function body(text: string, extra: Partial<PostBody> = {}): PostBody {
  return { text, title: null, subreddit: null, imagePrompt: null, sourceIds: [], ...extra };
}

function review(score: number, suggestions: string[]): PostReview {
  return { score, issues: [], suggestions };
}

export function makePost(
  platform: Platform,
  postBody: PostBody,
  postReview: PostReview | null,
  createdAt: string,
): GeneratedPost {
  return {
    id: id('d'),
    platform,
    current: {
      id: id('e'),
      versionNo: 1,
      author: 'ai',
      body: postBody,
      review: postReview,
      createdAt,
    },
  };
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

const SOURCES_AGENTS: Source[] = [
  {
    id: id('f'),
    url: 'https://example.com/reports/ai-agents-in-operations',
    title: 'Example report: AI agents in operations teams',
    publisher: 'example.com',
  },
  {
    id: id('f'),
    url: 'https://example.org/blog/support-triage-automation',
    title: 'Example article: automating first-line support triage',
    publisher: 'example.org',
  },
  {
    id: id('f'),
    url: 'https://example.net/finance/month-end-close',
    title: 'Example guide: shortening the month-end close',
    publisher: 'example.net',
  },
];

function agentsPosts(createdAt: string): GeneratedPost[] {
  const [a, b, c] = SOURCES_AGENTS.map((source) => source.id);
  return [
    makePost(
      'linkedin',
      body(
        'AI agents stopped being a demo for us this year.\n\nWe moved three internal workflows to agents: invoice matching, first-line support triage and the weekly report. The result was not fewer people. It was fewer hand-offs.\n\nWhat changed:\n• Tickets reach the right person on the first try\n• Finance closes the month faster\n• Analysts review reports instead of compiling them\n\nThe lesson: start with a boring, high-volume process, measure it for a month, then automate one step at a time.\n\nWhich process would you hand to an agent first?\n\n#AI #Automation #FutureOfWork',
        {
          imagePrompt: 'Clean diagram of three workflows flowing into one AI agent, monochrome',
          sourceIds: [a!, b!],
        },
      ),
      review(88, [
        'Name one concrete metric in the second paragraph.',
        'Shorten the list to two bullets for mobile.',
      ]),
      createdAt,
    ),
    makePost(
      'instagram',
      body(
        'AI agents are the new teammates 🤝\n\nWe handed three repetitive workflows to agents and the team got hours back every week. Swipe to see what we automated first 👉\n\nLink in bio for the full story.\n\n#AIagents #Automation #Productivity #TechTeam',
        { imagePrompt: 'Carousel cover: "3 workflows we gave to AI" in bold type, 4:5' },
      ),
      review(84, ['Lead with a number in the first line.']),
      createdAt,
    ),
    makePost(
      'x',
      body(
        'We gave 3 boring workflows to AI agents: support triage, invoice matching, weekly reports.\n\nNot fewer people. Fewer hand-offs.\n\nStart with your most repetitive process. #AI',
        { imagePrompt: 'Minimal 16:9 graphic: "Fewer hand-offs" in large type', sourceIds: [b!] },
      ),
      review(91, ['Consider ending with a question to drive replies.']),
      createdAt,
    ),
    makePost(
      'facebook',
      body(
        'Big change at Obsio this quarter: AI agents now handle three of our most repetitive workflows.\n\nSupport tickets are routed on the first try, invoices are matched automatically, and the weekly report drafts itself so the team can focus on decisions.\n\nCurious how it could work for your business? Send us a message and we will walk you through it.',
        { imagePrompt: 'Team photo style illustration with an AI assistant icon', sourceIds: [c!] },
      ),
      review(79, [
        'Add a clearer call to action button text.',
        'Break the second paragraph into two lines.',
      ]),
      createdAt,
    ),
    makePost(
      'threads',
      body(
        "hot take: the best first job for an AI agent is the most boring process in your company.\n\nours was invoice matching. what's yours? #AIagents",
      ),
      review(86, []),
      createdAt,
    ),
    makePost(
      'reddit',
      body(
        "We're a ~40 person software company. Over the last quarter we moved three internal workflows to AI agents: support triage, invoice matching and our weekly ops report.\n\nWhat worked: starting with the highest-volume, lowest-risk process and keeping a human approval step for anything customer-facing.\n\nWhat didn't: trying to automate a process we hadn't documented first.\n\nHappy to answer questions about the setup. Disclosure: I work at the company.",
        {
          title:
            "We moved 3 internal workflows to AI agents. Here's what changed (and what didn't)",
          subreddit: 'automation',
          sourceIds: [a!],
        },
      ),
      review(82, ['Mention how long the rollout took.']),
      createdAt,
    ),
  ];
}

function genericPosts(topic: string, createdAt: string, tags: string[]): GeneratedPost[] {
  const hash = tags.map((tag) => `#${tag}`);
  return ALL.map((platform, index) => {
    const texts: Record<Platform, PostBody> = {
      linkedin: body(
        `${topic}.\n\nHere is what we learned and why it matters for teams like yours. Three short points, one clear takeaway, and a question at the end.\n\nWhat would you add?\n\n${hash.slice(0, 3).join(' ')}`,
      ),
      instagram: body(
        `${topic} ✨\n\nSave this for later and share it with your team.\n\n${hash.join(' ')}`,
        {
          imagePrompt: `Bold typographic poster about: ${topic}`,
        },
      ),
      x: body(`${topic}. Short thread below 👇 ${hash[0] ?? ''}`.trim()),
      facebook: body(
        `${topic}.\n\nWe put together a short guide for our community. Let us know in the comments what you think.`,
      ),
      threads: body(`${topic.toLowerCase()}. thoughts? ${hash[0] ?? ''}`.trim()),
      reddit: body(
        `${topic}. Sharing what worked for us and happy to answer questions. Disclosure: I work at the company.`,
        {
          title: topic,
          subreddit: 'smallbusiness',
        },
      ),
    };
    return makePost(platform, texts[platform], review(70 + ((index * 7) % 25), []), createdAt);
  });
}

function idea(
  prompt: string,
  hours: number,
  options: Partial<Pick<Idea, 'tone' | 'audience' | 'researchEnabled' | 'platforms'>> = {},
): Idea {
  return {
    id: id('a'),
    prompt,
    tone: options.tone ?? 'professional',
    audience: options.audience ?? '',
    platforms: options.platforms ?? ALL,
    researchEnabled: options.researchEnabled ?? true,
    createdAt: hoursAgo(hours),
  };
}

export function createMockIdeas(): MockIdea[] {
  const agents = idea(
    'Create a company post about how AI agents are changing business automation.',
    2,
    {
      audience: 'Founders and operations leads',
    },
  );
  const hiring = idea(
    'We are hiring a Senior React Native developer in Surat. Hybrid, 5+ years.',
    20,
    {
      tone: 'friendly',
      researchEnabled: false,
    },
  );
  const launch = idea('Launch post for our new client onboarding portal.', 46, { tone: 'bold' });
  const cloud = idea('5 practical ways startups can cut their cloud bill.', 70, {
    tone: 'educational',
  });
  const festival = idea('Festive greetings post for our clients and team.', 96, {
    tone: 'friendly',
    researchEnabled: false,
  });

  return [
    {
      idea: agents,
      runId: id('b'),
      status: 'done',
      error: null,
      summary:
        'Example summary: companies are moving repetitive back-office workflows to AI agents, starting with support triage and finance operations, and keeping humans in the approval loop.',
      sources: SOURCES_AGENTS,
      posts: agentsPosts(agents.createdAt),
    },
    {
      idea: hiring,
      runId: id('b'),
      status: 'done',
      error: null,
      summary: null,
      sources: [],
      posts: genericPosts(
        "We're hiring a Senior React Native developer in Surat",
        hiring.createdAt,
        ['hiring', 'ReactNative', 'SuratJobs'],
      ),
    },
    {
      idea: launch,
      runId: id('b'),
      status: 'done',
      error: null,
      summary:
        'Example summary: client onboarding portals reduce back-and-forth emails during project kickoff.',
      sources: [SOURCES_AGENTS[0]!],
      posts: genericPosts('Meet our new client onboarding portal', launch.createdAt, [
        'ProductLaunch',
        'ClientExperience',
      ]),
    },
    {
      idea: cloud,
      runId: id('b'),
      status: 'done',
      error: null,
      summary:
        'Example summary: right-sizing, reserved capacity and turning off idle environments are the usual first savings.',
      sources: [SOURCES_AGENTS[2]!],
      posts: genericPosts('5 practical ways startups can cut their cloud bill', cloud.createdAt, [
        'CloudCosts',
        'DevOps',
        'Startups',
      ]),
    },
    {
      idea: festival,
      runId: id('b'),
      status: 'failed',
      error:
        'The AI service is busy right now. Your credits were refunded. Please try again in a minute.',
      summary: null,
      sources: [],
      posts: [],
    },
  ];
}

export const MOCK_PLATFORMS = ALL;
export { agentsPosts, genericPosts };
