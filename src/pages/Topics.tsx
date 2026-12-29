import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, Heart, Share } from 'lucide-react';
import Scene from '../components/Scene';
import { usePaused } from '../hooks/usePaused';
import topics from '../data/links.json';
import { addLike, getLinkLikes, getPageAnalytics, isLive, removeLike, trackPageView } from '../lib/analytics';
import './Topics.css';

const HINT = 'Swipe up for more, sideways for topics';
const isWide = () => matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 500px)').matches;
const scrollStyle = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');

const Topics = () => {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const at = topics.findIndex((topic) => topic.path === pathname);
  const topic = topics[at];

  // The page arrives with one topic. Its neighbours join once scripts run.
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState(0);
  const [paused, setPaused] = usePaused();
  const [likes, setLikes] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [message, setMessage] = useState('');
  const [burst, setBurst] = useState<{ x: number; y: number; id: number } | null>(null);

  const pager = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const latest = useRef(at);
  const from = useRef(at);
  const counted = useRef(new Set<string>());
  const press = useRef<{ x: number; y: number } | null>(null);
  const lastTap = useRef<{ x: number; y: number; time: number } | null>(null);
  const hold = useRef(0);

  const section = (index: number) => pager.current?.children[index] as HTMLElement | undefined;
  const link = topic.links[card];
  const slugOf = (index: number) => `${topic.path}#${topic.links[index].id}`;
  const address = `https://nikhilkulkarni1755.com${topic.path}`;

  const say = (text: string) => setMessage(text);
  useEffect(() => {
    if (!message || message === HINT) return;
    const timer = setTimeout(() => setMessage(''), 1800);
    return () => clearTimeout(timer);
  }, [message]);
  const dismissHint = () => {
    setMessage((shown) => (shown === HINT ? '' : shown));
    localStorage.setItem('seen', '1');
  };

  useLayoutEffect(() => {
    // The first render has to match the saved HTML, so what this browser knows comes after
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    setLikes(JSON.parse(localStorage.getItem('likes') || '[]'));
    if (!localStorage.getItem('seen') && !isWide()) setMessage(HINT);

    // Turning a phone changes the width of every topic
    const resize = new ResizeObserver(() =>
      pager.current?.scrollTo({ left: latest.current * pager.current.clientWidth, behavior: 'instant' })
    );
    resize.observe(pager.current!);
    return () => resize.disconnect();
  }, []);

  useLayoutEffect(() => {
    // A swipe is already there. A link or the Back button isn't.
    if (!state?.swiped || !ready) {
      latest.current = at;
      pager.current?.scrollTo({ left: at * pager.current.clientWidth, behavior: 'instant' });
    }
    // Keyboard focus comes along, unless a swipe left it on a tab or button that's still there
    if (from.current !== at && (!state?.swiped || document.activeElement?.closest('.topic')))
      section(at)?.querySelector('h2')?.focus({ preventScroll: true });
    from.current = at;
    document.querySelector('.topic-tabs [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [at, ready, state]);

  useEffect(() => {
    if (isLive()) getLinkLikes().then(setCounts);
  }, []);

  // One view per topic per visit, and only for topics someone stopped at
  useEffect(() => {
    if (counted.current.has(topic.path)) return;
    const timer = setTimeout(() => {
      counted.current.add(topic.path);
      trackPageView(topic.name);
    }, 1000);
    return () => clearTimeout(timer);
  }, [topic]);

  const cardIn = (index: number) => {
    const scroller = section(index);
    if (isWide() || !scroller) return 0;
    const cards = [...scroller.querySelectorAll<HTMLElement>('.card')];
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) return cards.length - 1;
    const top = scroller.scrollTop + scroller.querySelector<HTMLElement>('.picture')!.offsetHeight + 60;
    return Math.max(0, cards.filter((element) => element.offsetTop <= top).length - 1);
  };

  const onSwipe = () => {
    const index = Math.round(pager.current!.scrollLeft / pager.current!.clientWidth);
    if (!ready || index === latest.current || !topics[index]) return;
    latest.current = index;
    setCard(cardIn(index));
    dismissHint();
    navigate(topics[index].path, { replace: true, state: { swiped: true } });
  };

  const onScrollCards = () => {
    const index = cardIn(at);
    if (index === card) return;
    setCard(index);
    dismissHint();
  };

  const go = (index: number) => {
    if (topics[index]) pager.current?.scrollTo({ left: index * pager.current.clientWidth, behavior: scrollStyle() });
  };
  const step = (index: number) =>
    section(at)?.querySelectorAll('.card')[index]?.scrollIntoView({ block: 'start', behavior: scrollStyle() });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') go(latest.current + 1);
      else if (event.key === 'ArrowLeft') go(latest.current - 1);
      else return;
      event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const like = async (index: number, keep = false) => {
    const slug = slugOf(index);
    const liked = likes.includes(slug);
    if (liked && keep) return;
    const next = liked ? likes.filter((other) => other !== slug) : [...likes, slug];
    setLikes(next);
    localStorage.setItem('likes', JSON.stringify(next));
    setCounts({ ...counts, [slug]: (counts[slug] ?? 0) + (liked ? -1 : 1) });
    const page = isLive() && (await getPageAnalytics(slug));
    if (page) await (liked ? removeLike(page.id) : addLike(page.id));
  };

  const copy = () => navigator.clipboard.writeText(address).then(() => say('Link copied'), () => say(address));
  const share = () =>
    navigator.share
      ? navigator.share({ title: `${topic.name} | Nikhil Kulkarni`, url: address }).catch((error) => {
          if (error.name !== 'AbortError') copy();
        })
      : copy();

  // Swipes are the browser's own scrolling, which cancels a press before it becomes a tap or a hold
  const letGo = () => {
    clearTimeout(hold.current);
    press.current = null;
  };
  const onPointerDown = (event: PointerEvent) => {
    letGo();
    const target = event.target as HTMLElement;
    if (!event.isPrimary || target.closest('a, button')) return;
    press.current = { x: event.clientX, y: event.clientY };
    if (target.closest('.picture')) {
      hold.current = window.setTimeout(() => {
        letGo();
        menu.current?.showModal();
      }, 480);
    }
  };
  const onPointerMove = ({ clientX, clientY }: PointerEvent) => {
    if (press.current && Math.hypot(clientX - press.current.x, clientY - press.current.y) > 10) letGo();
  };
  const onPointerUp = ({ clientX: x, clientY: y, timeStamp: time, pointerType, target }: PointerEvent) => {
    const pressed = press.current;
    letGo();
    if (!pressed || (pointerType === 'mouse' && !(target as HTMLElement).closest('.picture'))) return;
    const before = lastTap.current;
    if (before && time - before.time < 320 && Math.hypot(x - before.x, y - before.y) < 40) {
      lastTap.current = null;
      setBurst({ x, y, id: time });
      like(card, true);
    } else lastTap.current = { x, y, time };
  };

  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  };

  const likeButton = (index: number) => {
    const liked = likes.includes(slugOf(index));
    const count = counts[slugOf(index)];
    return (
      <button
        onClick={() => like(index)}
        aria-pressed={liked}
        aria-label={`Like: ${topic.links[index].title}${count > 0 ? `, ${count} so far` : ''}`}
        className={liked ? 'liked' : ''}
      >
        <Heart />
        {count > 0 && count}
      </button>
    );
  };

  return (
    <div className="topics" style={{ '--dark': topic.dark, '--light': topic.light } as React.CSSProperties}>
      <nav className="topic-tabs" aria-label="Topics">
        {topics.map((other, index) => (
          <Link
            key={other.path}
            to={other.path}
            replace
            aria-current={index === at ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              go(index);
            }}
          >
            {other.name}
          </Link>
        ))}
      </nav>

      <div
        ref={pager}
        className="pager"
        onScroll={onSwipe}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={letGo}
        onContextMenu={(event) => {
          if ((event.target as HTMLElement).closest('.picture')) event.preventDefault();
        }}
      >
        {topics.map((other, index) =>
          ready || index === at ? (
            <section
              key={other.path}
              className="topic"
              inert={index !== at}
              onScroll={index === at ? onScrollCards : undefined}
              style={{ '--dark': other.dark, '--light': other.light } as React.CSSProperties}
            >
              <h1 className="sr-only">{index ? other.name : 'Nikhil Kulkarni'}</h1>
              <div className="picture">
                <Scene
                  name={other.scene}
                  alt={other.alt}
                  focus={other.focus}
                  active={index === at}
                  paused={paused}
                  onPause={() => setPaused(!paused)}
                />
              </div>
              {other.links.map((item, position) => (
                <article key={item.id} className="card">
                  <h2 tabIndex={-1}>{item.title}</h2>
                  <p>{item.text}</p>
                  <Link
                    to={item.url}
                    className={position ? 'action' : 'action first'}
                    {...(item.url.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  >
                    {item.action}
                  </Link>
                  <span className="wide-only">
                    {index === at && likeButton(position)}
                  </span>
                </article>
              ))}
            </section>
          ) : null
        )}
      </div>

      <div className="rail" aria-hidden="true">
        {topic.links.map((item, index) => (
          <i key={item.id} className={index === card ? 'on' : ''} />
        ))}
      </div>
      <button
        className={card === topic.links.length - 1 ? 'down last' : 'down'}
        aria-label={card === topic.links.length - 1 ? 'Back to first item' : 'Next item'}
        onClick={() => step((card + 1) % topic.links.length)}
      >
        <ChevronDown />
      </button>
      <p className="message" role="status">
        {message}
      </p>

      <div className="bar">
        <span className="phone-only">{likeButton(card)}</span>
        <button onClick={share} aria-label="Share this topic">
          <Share />
        </button>
        <button onClick={() => menu.current?.showModal()} aria-label="More actions">
          <Ellipsis />
        </button>
        <span className="where" role="status">
          <span className="sr-only">{topic.name}, </span>
          <span className="phone-only">
            {card + 1} of {topic.links.length}
          </span>
          <span className="wide-only">
            Topic {at + 1} of {topics.length}
          </span>
        </span>
        <button onClick={() => go(at - 1)} disabled={!at} aria-label="Previous topic">
          <ChevronLeft />
        </button>
        <button onClick={() => go(at + 1)} disabled={at === topics.length - 1} aria-label="Next topic">
          <ChevronRight />
        </button>
      </div>

      {burst && <Heart key={burst.id} className="burst" style={{ left: burst.x, top: burst.y }} aria-hidden="true" />}

      <dialog ref={menu} className="sheet" aria-labelledby="menu-title" onClick={closeOnBackdrop}>
        <h2 id="menu-title">{link.title}</h2>
        {/* Every choice closes the sheet */}
        <div onClick={() => menu.current?.close()}>
          <Link to={link.url} {...(link.url.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
            {link.action}
          </Link>
          <button onClick={copy}>Copy link to this topic</button>
          <button onClick={share}>Share</button>
          <button onClick={() => setPaused(!paused)}>{paused ? 'Play picture' : 'Pause picture'}</button>
          <button onClick={() => help.current?.showModal()}>Getting around</button>
          <button>Cancel</button>
        </div>
      </dialog>

      <dialog ref={help} className="sheet" aria-labelledby="help-title" onClick={closeOnBackdrop}>
        <h2 id="help-title">Getting around</h2>
        <dl>
          <dt>Swipe up</dt>
          <dd>Next item. Or tap the down arrow</dd>
          <dt>Swipe sideways</dt>
          <dd>Next topic. Or tap a name at the top</dd>
          <dt>Double-tap</dt>
          <dd>Like. Or tap the heart</dd>
          <dt>Hold the picture</dt>
          <dd>Copy link, share, pause. Or tap the three dots</dd>
          <dt>Keyboard</dt>
          <dd>Left and right arrows change topic. Tab reaches everything else</dd>
        </dl>
        <button onClick={() => help.current?.close()}>Got it</button>
      </dialog>
    </div>
  );
};

export default Topics;
