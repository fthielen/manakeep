import { useState } from 'react'

const tabs = [
  { name: 'Decks', icon: 'decks', title: 'A home for every deck.', text: 'Your next idea starts here. Deck building arrives in Stage 5.' },
  { name: 'Collection', icon: 'collection', title: 'Every card, accounted for.', text: 'Your collection will live here. Search and collection arrive in Stage 2.' },
  { name: 'Lists', icon: 'lists', title: 'Keep your cards in order.', text: 'Binders, wishlists and trade lists, without limits. Lists arrive in Stage 3.' },
  { name: 'Search', icon: 'search', title: 'Find your next favourite.', text: 'Search Magic cards and explore printings. Scryfall search arrives in Stage 2.' },
  { name: 'Settings', icon: 'settings', title: 'Make yourself at home.', text: 'Private GitHub sync and backup settings arrive in Stage 1.' },
] as const

type IconName = typeof tabs[number]['icon']
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    decks: <><rect x="7" y="4" width="13" height="17" rx="2" /><path d="M4 17 2 6a2 2 0 0 1 1.6-2.3L14 2" /><path d="M11 9h5m-5 4h5" /></>,
    collection: <><rect x="3" y="3" width="7" height="8" rx="1" /><rect x="14" y="3" width="7" height="8" rx="1" /><rect x="3" y="15" width="7" height="6" rx="1" /><rect x="14" y="15" width="7" height="6" rx="1" /></>,
    lists: <><path d="M9 6h12M9 12h12M9 18h12" /><path d="M3 6h.01M3 12h.01M3 18h.01" strokeWidth="3" /></>,
    search: <><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></>,
    settings: <><path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z" /><circle cx="12" cy="12" r="3" /></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export default function App() {
  const [active, setActive] = useState<(typeof tabs)[number]>(tabs[0])
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="ManaKeep home"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" /><span>ManaKeep<small>YOUR PERSONAL CARD ROOM</small></span></a>
        <nav aria-label="Main navigation">{tabs.map(tab => (
          <button key={tab.name} aria-current={active.name === tab.name ? 'page' : undefined} onClick={() => setActive(tab)}><Icon name={tab.icon} /><span>{tab.name}</span></button>
        ))}</nav>
        <p className="sidebar-note">A place for your cards.<br />Room for every idea.</p>
      </aside>
      <main id="main-content">
        <header><span className="eyebrow">YOUR CARD ROOM</span><span className="stage-label">Stage 0 · Foundation</span></header>
        <div className="page-heading"><h1>{active.name}</h1><p>{active.name === 'Decks' ? 'Big ideas. All the room you need.' : 'Your personal Magic companion.'}</p></div>
        <section className="empty-state" aria-labelledby="empty-title">
          <div className="card-motif" aria-hidden="true"><div /><div /><div><Icon name={active.icon} /></div></div>
          <span className="eyebrow">A FRESH START</span>
          <h2 id="empty-title">{active.title}</h2><p>{active.text}</p>
          <span className="coming-soon">Your space is ready. More to come.</span>
        </section>
        {active.name === 'Settings' && <section className="settings-info">
          <h2>Install ManaKeep</h2><p>On iPhone, open this app in Safari, tap Share, then Add to Home Screen. Open it once while online before trying it offline.</p>
          <h2>About</h2><p>ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.</p>
          <p>Card data and images will be provided by <a href="https://scryfall.com">Scryfall</a>. ManaKeep is not affiliated with Scryfall.</p>
        </section>}
        <footer>ManaKeep <span>Built for your collection, at your pace.</span></footer>
      </main>
    </div>
  )
}
