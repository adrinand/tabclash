import { Link } from 'react-router'
import { renderSVG } from 'uqr'
import { startUrl } from '../api/auth'
import { clearRedirect } from '../auth/redirect'
import type { Match } from '../api/types'
import { BrandLockup, MascotSticker } from '../components/Brand'
import { GoogleIcon, Icon, SlackIcon, SportIcon } from '../components/icons'
import { MatchCard } from '../components/MatchList'

const demoMatch: Match = {
  id: 'riverside-demo',
  group_id: 'riverside',
  created_by: 'ben',
  submitted_by: 'ben',
  sport: 'foosball',
  format: 'doubles',
  state: 'valid',
  best_of: 1,
  score: { final: [10, 7] },
  friendly: false,
  has_open_dispute: false,
  revision: 3,
  created_at: new Date().toISOString(),
  submitted_at: null,
  valid_at: null,
  participants: [
    {
      user_id: 'ana',
      name: 'Ana',
      avatar: null,
      side: 'A',
      accepted_at: null,
    },
    {
      user_id: 'marco',
      name: 'Marco',
      avatar: null,
      side: 'A',
      accepted_at: null,
    },
    {
      user_id: 'ben',
      name: 'Ben',
      avatar: null,
      side: 'B',
      accepted_at: null,
    },
    {
      user_id: 'carla',
      name: 'Carla',
      avatar: null,
      side: 'B',
      accepted_at: null,
    },
  ],
  open_slots: [],
}

function OAuthLink({
  provider,
  className = '',
}: {
  provider: 'google' | 'slack'
  className?: string
}) {
  const isGoogle = provider === 'google'
  return (
    <a
      href={startUrl(provider)}
      onClick={() => clearRedirect()}
      className={`inline-flex h-[52px] items-center justify-center gap-2.5 rounded-[15px] border-[1.5px] border-line-strong bg-white px-5 text-[15px] font-black whitespace-nowrap text-ink shadow-[0_3px_0_#EAE2D3] transition hover:bg-sand active:translate-y-0.5 active:shadow-none ${className}`}
    >
      {isGoogle ? <GoogleIcon size={20} /> : <SlackIcon size={20} />}
      <span>Continue with {isGoogle ? 'Google' : 'Slack'}</span>
    </a>
  )
}

const featureStrip = [
  { label: 'Foosball & Table tennis', dot: 'bg-foos' },
  { label: 'Singles & doubles', dot: 'bg-tt' },
  { label: 'Private groups', dot: 'bg-brand' },
  { label: 'Elo per group & sport', dot: 'bg-gold-deep' },
  { label: 'Live match updates', dot: 'bg-win' },
  { label: 'Installable PWA', dot: 'bg-violet-brand' },
]

const steps = [
  {
    n: '01',
    badge: 'bg-brand',
    iconBox: 'bg-brand-soft text-brand',
    icon: 'users' as const,
    title: 'Round up your crew',
    body: 'Create a group in two quick questions and share one invite link. Enable foosball, table tennis or both — and pick who can create matches.',
    visual: (
      <div className="mt-auto flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-line bg-white px-3 py-2.5">
        <span className="truncate text-[12px] font-extrabold text-brand-ink">
          tabclash.app/join/riv-8f3k2
        </span>
        <span className="rounded-full bg-brand-soft px-2 py-1 text-[10.5px] font-extrabold text-brand-ink">
          Copy
        </span>
      </div>
    ),
  },
  {
    n: '02',
    badge: 'bg-foos-strong',
    iconBox: 'bg-foos-soft text-foos-strong',
    icon: 'boltSolid' as const,
    title: 'Open a lobby & play',
    body: 'You start on Team A. Teammates join open slots from the group feed or a shared match link / QR code — and the lobby updates live.',
    visual: (
      <div className="mt-auto flex items-center gap-2">
        <span className="flex-1 rounded-xl bg-brand-soft px-2 py-2.5 text-center text-[12px] font-black text-brand-ink">
          Team A · Ana
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink font-display text-[10px] font-bold text-white">
          VS
        </span>
        <span className="flex-1 rounded-xl border-[1.5px] border-dashed border-foos-border bg-foos-soft px-2 py-2.5 text-center text-[12px] font-black text-foos-ink">
          + Open slot
        </span>
      </div>
    ),
  },
  {
    n: '03',
    badge: 'bg-win',
    iconBox: 'bg-win-soft text-win',
    icon: 'checkCircle' as const,
    title: 'Confirm & climb',
    body: 'Submit the score in seconds. Opponents confirm or dispute — and undisputed results auto-validate after 24 hours, updating ratings and XP.',
    visual: (
      <div className="mt-auto flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-line bg-white px-3 py-2.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-win px-2.5 py-1 text-[11px] font-extrabold text-white">
          <Icon name="check" size={12} /> Confirmed
        </span>
        <span className="rounded-full bg-win-soft px-2.5 py-1 text-[12px] font-extrabold text-win-ink">
          +18 Elo
        </span>
      </div>
    ),
  },
]

const badges = [
  {
    icon: 'trophy' as const,
    label: 'First win',
    cls: 'bg-gold-soft text-gold-deep',
  },
  {
    icon: 'flame' as const,
    label: 'On fire',
    cls: 'bg-foos-soft text-foos-strong',
  },
  {
    icon: 'calendar' as const,
    label: 'Regular',
    cls: 'bg-brand-soft text-brand',
  },
]

export function Landing() {
  const qrSvg = renderSVG('https://tabclash.app/matches/m-4821', {
    ecc: 'M',
    border: 2,
    pixelSize: 8,
    whiteColor: '#ffffff',
    blackColor: '#1E1B4B',
  })
  const qrDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`

  return (
    <div className="min-h-dvh overflow-x-clip bg-chalk font-sans text-ink">
      <header className="border-b-[1.5px] border-line bg-chalk">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:h-20 sm:px-6">
          <Link to="/" aria-label="Tabclash home" className="shrink-0">
            <span className="sm:hidden">
              <BrandLockup size={34} />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLockup size={42} />
            </span>
          </Link>

          <nav
            aria-label="Landing sections"
            className="hidden items-center gap-8 text-[14.5px] font-extrabold text-muted lg:flex"
          >
            <a href="#how-it-works" className="transition hover:text-ink">
              How it works
            </a>
            <a href="#features" className="transition hover:text-ink">
              Features
            </a>
            <a href="#sports" className="transition hover:text-ink">
              Foosball &amp; Pong
            </a>
            <a href="#private" className="transition hover:text-ink">
              Private by default
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/signin"
              className="inline-flex h-10 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4 text-[13.5px] font-black text-ink shadow-[0_2px_0_#EAE2D3] transition hover:bg-sand sm:h-11 sm:px-5 sm:text-[14px]"
            >
              Sign in
            </Link>
            <a
              href="#get-started"
              className="hidden h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[14px] font-black text-white shadow-[0_3px_0_#3730A3] transition hover:bg-brand-dark active:translate-y-0.5 active:shadow-none sm:inline-flex"
            >
              <span>Get started</span>
              <Icon name="arrowRight" size={16} />
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1200px] px-4 pt-10 pb-14 sm:px-6 lg:flex lg:items-center lg:gap-12 lg:pt-[58px] lg:pb-[68px]">
          <div className="flex flex-col gap-5 lg:w-[578px] lg:shrink-0 lg:gap-[22px]">
            <div className="flex w-fit items-center gap-2 rounded-full border-[1.5px] border-brand-border bg-brand-soft px-3.5 py-2">
              <span className="text-foos-strong">
                <SportIcon sport="foosball" size={17} />
              </span>
              <span className="text-[12px] font-black text-brand-ink sm:text-[13px]">
                Foosball &amp; Table Tennis leagues
              </span>
              <span className="text-tt">
                <SportIcon sport="table_tennis" size={17} />
              </span>
            </div>

            <h1 className="font-display text-[42px] leading-[1.05] font-bold text-ink sm:text-5xl lg:text-[66px] lg:leading-[1.04]">
              Settle the score.
              <br />
              <span className="text-brand">Brag all week.</span>
            </h1>

            <p className="max-w-[540px] text-[16px] leading-[1.5] font-bold text-muted sm:text-[19px]">
              Tabclash turns casual foosball and table tennis into a friendly
              private league. Open a match lobby, log scores in seconds, and
              make every lunchtime grudge match official.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:gap-3.5">
              <OAuthLink provider="google" />
              <OAuthLink provider="slack" />
            </div>

            <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-muted sm:text-[13px]">
              <Icon name="lock" size={14} className="text-tt" />
              <span>
                No passwords. Just your name, avatar and verified email.
              </span>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border-[1.5px] border-line bg-white px-4 py-3.5">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-foos-soft text-foos-strong">
                <Icon name="link" size={19} />
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-[13.5px] font-black text-ink sm:text-[14px]">
                  Got an invite link from a teammate?
                </span>
                <span className="text-[12px] leading-[1.35] font-bold text-muted sm:text-[12.5px]">
                  Just open it — you’ll be asked to sign in once and land
                  straight in their group.
                </span>
              </div>
            </div>
          </div>

          {/* Product showcase */}
          <div className="mt-10 flex flex-col gap-4 rounded-[28px] bg-brand p-4 shadow-[0_8px_0_#3730A3] sm:rounded-[36px] sm:p-6 lg:mt-0 lg:flex-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2.5 rounded-2xl bg-white px-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foos-soft text-foos">
                  <Icon name="flameSolid" size={20} />
                </span>
                <div className="flex flex-col">
                  <span className="font-display text-[19px] leading-none font-bold text-ink">
                    3 weeks
                  </span>
                  <span className="text-[11px] font-extrabold text-muted">
                    weekly streak
                  </span>
                </div>
              </div>
              <div className="flex flex-col justify-center gap-1.5 rounded-2xl bg-white px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-black text-ink">
                    Level 3
                  </span>
                  <span className="text-[11px] font-black text-gold-ink">
                    240 XP
                  </span>
                </div>
                <div className="h-[7px] overflow-hidden rounded-full bg-gold-soft">
                  <div className="h-full w-[70%] rounded-full bg-gold-deep" />
                </div>
              </div>
            </div>

            <div aria-hidden="true" inert className="pointer-events-none">
              <MatchCard
                match={demoMatch}
                viewerId="ana"
                personal
                groupName="Riverside Rec Club"
              />
            </div>

            <div className="flex items-end gap-3">
              <div className="flex flex-1 flex-col gap-2 rounded-2xl bg-white px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-black tracking-wide text-muted uppercase">
                    Foosball singles board
                  </span>
                  <span className="text-gold-deep">
                    <Icon name="trophySolid" size={14} />
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-gold-soft px-2 py-1.5 text-[11.5px] font-black text-ink">
                  <span>1 · Marco</span>
                  <span className="font-display text-[14px] font-bold">
                    1284
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-brand-soft px-2 py-1.5 text-[11.5px] font-black text-brand-ink">
                  <span>2 · Ana (You)</span>
                  <span className="font-display text-[14px] font-bold">
                    1218
                  </span>
                </div>
              </div>
              <MascotSticker
                pose="wave"
                size={116}
                className="-mr-3 -mb-2 hidden shrink-0 sm:block"
              />
            </div>
          </div>
        </section>

        {/* Feature strip */}
        <div className="border-y-[1.5px] border-line bg-white">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-4 sm:px-6">
            {featureStrip.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                <span className="text-[13px] font-extrabold text-ink sm:text-[14px]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* How it works */}
        <section
          id="how-it-works"
          className="scroll-mt-4 bg-white py-16 lg:py-20"
        >
          <div className="mx-auto flex max-w-[1200px] flex-col gap-9 px-4 sm:px-6">
            <div className="flex flex-col items-center gap-2.5 text-center">
              <span className="text-[12px] font-black tracking-[1.4px] text-brand uppercase sm:text-[13px]">
                How it works
              </span>
              <h2 className="font-display text-[30px] leading-tight font-bold text-ink sm:text-[40px]">
                From “rematch?” to settled score
              </h2>
              <p className="max-w-2xl text-[15px] font-bold text-muted sm:text-[17px]">
                Built for games that happen between meetings — not another
                spreadsheet to maintain.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3 lg:gap-6">
              {steps.map((step) => (
                <div
                  key={step.n}
                  className="flex flex-col gap-3.5 rounded-[26px] border-[1.5px] border-line bg-chalk p-6 sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full px-3 py-1.5 text-[13px] font-black text-white ${step.badge}`}
                    >
                      {step.n}
                    </span>
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${step.iconBox}`}
                    >
                      <Icon name={step.icon} size={22} />
                    </span>
                  </div>
                  <h3 className="font-display text-[23px] font-bold text-ink sm:text-[25px]">
                    {step.title}
                  </h3>
                  <p className="text-[14px] leading-[1.5] font-bold text-muted sm:text-[15px]">
                    {step.body}
                  </p>
                  {step.visual}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature bento */}
        <section id="features" className="scroll-mt-4 bg-chalk py-16 lg:py-20">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6 lg:gap-9">
            <div className="flex flex-col gap-2.5">
              <span className="text-[12px] font-black tracking-[1.4px] text-brand uppercase sm:text-[13px]">
                Why you’ll keep checking it
              </span>
              <h2 className="font-display text-[30px] leading-tight font-bold text-ink sm:text-[40px]">
                Serious fairness. Not-so-serious vibe.
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
              {/* Tile 1 */}
              <div className="flex flex-col items-start gap-5 rounded-[26px] border-[1.5px] border-line bg-white p-6 sm:flex-row sm:items-center sm:gap-5 sm:p-6.5">
                <div className="flex flex-1 flex-col gap-2.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-win-soft text-win">
                    <Icon name="trophySolid" size={22} />
                  </span>
                  <h3 className="font-display text-[22px] leading-tight font-bold text-ink">
                    Winners you can’t miss
                  </h3>
                  <p className="text-[13.5px] leading-[1.45] font-bold text-muted">
                    Every match shows Team A vs Team B, the score, and a glowing
                    winner row. Your own matches tell you{' '}
                    <b className="text-ink">“You won”</b> or{' '}
                    <b className="text-ink">“You lost”</b> too.
                  </p>
                </div>
                <div className="w-full max-w-[272px] shrink-0 overflow-hidden rounded-2xl border-[1.5px] border-line bg-white">
                  <div className="border-b border-line bg-sand px-3 py-2 text-[11.5px] font-black text-ink">
                    Foosball · Singles
                  </div>
                  <div className="flex items-center justify-between bg-win-pale px-3 py-2.5">
                    <span className="text-[12.5px] font-extrabold text-ink">
                      A · Ana{' '}
                      <span className="rounded-full bg-brand px-1.5 py-0.5 text-[9px] text-white">
                        You
                      </span>
                    </span>
                    <span className="font-display text-[21px] font-bold text-win-ink">
                      10
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2.5">
                    <span className="text-[12.5px] font-bold text-muted">
                      B · Ben
                    </span>
                    <span className="font-display text-[18px] font-bold text-faint">
                      7
                    </span>
                  </div>
                  <div className="border-t border-line px-3 py-2 text-[11.5px] font-black text-win-ink">
                    You won with Team A
                  </div>
                </div>
              </div>

              {/* Tile 2 */}
              <div className="flex flex-col gap-3.5 rounded-[26px] border-[1.5px] border-line bg-white p-6 sm:p-6.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-gold-soft text-foos">
                    <Icon name="flameSolid" size={22} />
                  </span>
                  <h3 className="font-display text-[22px] leading-tight font-bold text-ink">
                    Streaks, XP &amp; shiny badges
                  </h3>
                </div>
                <p className="text-[14px] leading-[1.45] font-bold text-muted">
                  Private XP and levels reward showing up. Chase launch
                  achievements like <b className="text-ink">First win</b>,{' '}
                  <b className="text-ink">On fire</b> and{' '}
                  <b className="text-ink">Regular</b> — friendly games still
                  count toward your weekly streak.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {badges.map((badge) => (
                    <span
                      key={badge.label}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-black text-ink ${badge.cls}`}
                    >
                      <Icon name={badge.icon} size={14} />
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Tile 3 */}
              <div className="flex flex-col gap-3.5 rounded-[26px] border-[1.5px] border-line bg-white p-6 sm:p-6.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-lose-soft text-lose-ink">
                    <Icon name="bolt" size={22} />
                  </span>
                  <h3 className="font-display text-[22px] leading-tight font-bold text-ink">
                    Rivals &amp; nemeses (just for you)
                  </h3>
                </div>
                <p className="text-[14px] leading-[1.45] font-bold text-muted">
                  Every group has “that” person. Track private rivalries and
                  head-to-head records per sport and format — visible only to
                  you.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1.5 text-[12px] font-black text-gold-ink">
                    <Icon name="flame" size={12} /> Rival
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lose-soft px-3 py-1.5 text-[12px] font-black text-lose-ink">
                    <Icon name="bolt" size={12} /> Nemesis
                  </span>
                  <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[12px] font-black text-brand-ink">
                    vs Ben · 4–3 to you
                  </span>
                </div>
              </div>

              {/* Tile 4 */}
              <div className="flex flex-col items-start gap-5 rounded-[26px] border-[1.5px] border-line bg-white p-6 sm:flex-row sm:items-center sm:p-6.5">
                <div className="flex flex-1 flex-col gap-2.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-brand-soft text-brand">
                    <Icon name="share" size={22} />
                  </span>
                  <h3 className="font-display text-[22px] leading-tight font-bold text-ink">
                    Easy joins. Fair disputes.
                  </h3>
                  <p className="text-[13.5px] leading-[1.45] font-bold text-muted">
                    Join from the feed or scan a match QR. Results need opponent
                    confirmation, and group admins resolve disputes fairly.
                  </p>
                  <div>
                    <span className="rounded-full bg-win-soft px-3 py-1.5 text-[11.5px] font-extrabold text-win-ink">
                      ● Live match updates
                    </span>
                  </div>
                </div>
                <div className="shrink-0 rounded-2xl border-[1.5px] border-line bg-white p-2">
                  <img
                    src={qrDataUrl}
                    alt="Example match QR code"
                    className="h-[104px] w-[104px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sports */}
        <section id="sports" className="scroll-mt-4 bg-white py-16 lg:py-20">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 sm:px-6 lg:gap-6">
            <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
              <div className="flex flex-col gap-3.5 rounded-[28px] border-2 border-foos-border bg-[#FFF8F0] p-6 sm:p-7.5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-foos-soft text-foos-strong">
                    <SportIcon sport="foosball" size={34} />
                  </span>
                  <h3 className="font-display text-[28px] font-bold text-ink sm:text-[32px]">
                    Foosball
                  </h3>
                </div>
                <p className="text-[14.5px] leading-[1.5] font-bold text-muted sm:text-[15px]">
                  Singles or doubles, Best of 1, 3, 5, 7 or 9 — or lock a house
                  format in group settings so nobody argues about the rules.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-foos-soft px-3 py-1.5 text-[12px] font-extrabold text-foos-ink">
                    First to 10
                  </span>
                  <span className="rounded-full bg-foos-soft px-3 py-1.5 text-[12px] font-extrabold text-foos-ink">
                    Win by 2
                  </span>
                  <span className="rounded-full border border-foos-border bg-white px-3 py-1.5 text-[12px] font-extrabold text-muted">
                    Admin-fixed formats
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3.5 rounded-[28px] border-2 border-tt-border bg-[#F4FDFB] p-6 sm:p-7.5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-tt-soft text-tt-strong">
                    <SportIcon sport="table_tennis" size={34} />
                  </span>
                  <h3 className="font-display text-[28px] font-bold text-ink sm:text-[32px]">
                    Table tennis
                  </h3>
                </div>
                <p className="text-[14.5px] leading-[1.5] font-bold text-muted sm:text-[15px]">
                  Singles or doubles, Best of 1 up to 11. The score picker
                  enforces win-by-2 and deuce rules — fewer “wait, what was the
                  score?” moments.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-tt-soft px-3 py-1.5 text-[12px] font-extrabold text-tt-ink">
                    First to 11
                  </span>
                  <span className="rounded-full bg-tt-soft px-3 py-1.5 text-[12px] font-extrabold text-tt-ink">
                    Deuce-safe scoring
                  </span>
                  <span className="rounded-full border border-tt-border bg-white px-3 py-1.5 text-[12px] font-extrabold text-muted">
                    Per-game scores
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-[20px] border-[1.5px] border-violet-border bg-violet-soft px-4 py-4 sm:px-5.5">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-white text-violet-brand">
                <Icon name="heart" size={20} />
              </span>
              <p className="text-[14px] leading-snug font-bold text-ink sm:text-[15px]">
                <span className="font-display text-[18px] font-bold text-violet-ink sm:text-[19px]">
                  Friendly mode:
                </span>{' '}
                just playing for fun? Friendly matches still earn XP, streaks
                and achievements — they just don’t touch group Elo ratings.
              </p>
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section id="private" className="scroll-mt-4 bg-white pb-16 lg:pb-20">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-8 rounded-[32px] bg-ink p-7 sm:p-10 lg:flex-row lg:items-center lg:gap-9 lg:px-10.5 lg:py-9.5">
              <div className="flex max-w-[490px] flex-col gap-2.5">
                <h2 className="font-display text-[28px] leading-[1.15] font-bold text-white sm:text-[32px]">
                  Private crews.
                  <br />
                  Zero global noise.
                </h2>
                <p className="text-[14.5px] leading-[1.45] font-bold text-indigo-200 sm:text-[15.5px]">
                  Tabclash is built for your office or friend circle — not for
                  broadcasting your Tuesday defeat to strangers.
                </p>
              </div>
              <div className="flex flex-1 flex-col gap-3.5">
                {[
                  {
                    icon: 'users' as const,
                    title: 'Groups are private',
                    body: 'Only current members see matches, streams and leaderboards.',
                  },
                  {
                    icon: 'lock' as const,
                    title: 'Your stats, your business',
                    body: 'XP, weekly streaks and nemesis records are private to you.',
                  },
                  {
                    icon: 'trophy' as const,
                    title: 'Leaderboards with context',
                    body: 'Per-group Elo per sport & format — ranked after 5 rated games.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-white/10 text-[#FFC83D]">
                      <Icon name={item.icon} size={19} />
                    </span>
                    <div className="flex flex-col">
                      <span className="text-[14.5px] font-black text-white">
                        {item.title}
                      </span>
                      <span className="text-[12.5px] font-bold text-indigo-200">
                        {item.body}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section
          id="get-started"
          className="scroll-mt-4 bg-chalk py-14 lg:py-18"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 rounded-[34px] bg-brand p-7 shadow-[0_7px_0_#3730A3] sm:p-10 lg:flex-row lg:items-center lg:px-12 lg:py-11">
              <div className="flex flex-col gap-4">
                <h2 className="font-display text-[32px] leading-[1.08] font-bold text-white sm:text-[44px]">
                  Ready to settle the score?
                </h2>
                <p className="text-[15.5px] font-bold text-indigo-100 sm:text-[17.5px]">
                  Sign in with Google or Slack and start your group in two quick
                  questions.
                </p>
                <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:gap-3.5">
                  <OAuthLink provider="google" />
                  <OAuthLink provider="slack" />
                </div>
                <span className="text-[12.5px] font-bold text-indigo-200 sm:text-[13px]">
                  Installable as an app on your phone · Works on desktop too
                </span>
              </div>
              <MascotSticker
                pose="trophy"
                size={190}
                className="hidden shrink-0 sm:block lg:mr-2"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-[1.5px] border-line bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6">
          <BrandLockup size={34} />
          <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[13px] font-extrabold text-muted sm:text-[13.5px]">
            <Link to="/signin" className="text-brand-ink hover:underline">
              Sign in
            </Link>
            <span>Google &amp; Slack sign-in · No passwords</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
