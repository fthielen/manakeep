import { useState } from 'react'

const tabs = [
  { name: 'Decks', icon: 'decks', title: 'No decks yet', text: 'Your next idea starts here. Deck building arrives in Stage 5.' },
  { name: 'Collection', icon: 'collection', title: 'Your collection is empty', text: 'Your collection will live here. Search and collection arrive in Stage 2.' },
  { name: 'Lists', icon: 'lists', title: 'No lists yet', text: 'Binders, wishlists and trade lists, without limits. Lists arrive in Stage 3.' },
  { name: 'Search', icon: 'search', title: 'Search Magic cards', text: 'Search Magic cards and explore printings. Scryfall search arrives in Stage 2.' },
  { name: 'Settings', icon: 'settings', title: 'Settings', text: 'Private GitHub sync and backup settings arrive in Stage 1.' },
] as const

type IconName = typeof tabs[number]['icon']
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    decks: <><rect x="7" y="4" width="13" height="17" rx="2" /><path d="M4 17 2 6a2 2 0 0 1 1.6-2.3L14 2" /><path d="M11 9h5m-5 4h5" /></>,
    collection: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 11h5l1 3h6l1-3h5M9 7h6" /></>,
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
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="ManaKeep home"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" /><span>ManaKeep</span></a>
        <nav aria-label="Main navigation">{tabs.map(tab => (
          <button key={tab.name} aria-current={active.name === tab.name ? 'page' : undefined} onClick={() => setActive(tab)}><Icon name={tab.icon} /><span>{tab.name}</span></button>
        ))}</nav>

      </aside>
      <main id="main-content">
        <header className="page-heading"><h1>{active.name}</h1><span className="app-name">ManaKeep</span></header>
        {active.name === 'Collection' && <div className="collection-summary" aria-label="Empty collection"><div className="value-ring"><strong>—</strong><span>0 cards</span></div></div>}
        <div className="section-tabs">
          <span><Icon name={active.icon} />{active.name}</span>
          {active.name === 'Decks' && <span className="inactive-section">Explore</span>}
          {active.name === 'Collection' && <button onClick={() => setActive(tabs[2])}><Icon name="lists" />Lists</button>}
          {active.name === 'Lists' && <button onClick={() => setActive(tabs[1])}><Icon name="collection" />Collection</button>}
        </div>
        {active.name === 'Collection' ? <div className="collection-actions"><div><Icon name="collection" />All collection</div><button onClick={() => setActive(tabs[0])}><Icon name="decks" />Decks</button></div> : active.name !== 'Settings' && <div className="search-toolbar"><div className="search-row"><Icon name="search" /><input aria-label={`Search ${active.name.toLowerCase()}`} placeholder={`Search ${active.name === 'Search' ? 'cards' : active.name.toLowerCase()}`} disabled />{active.name === 'Decks' && <span className="view-label">DECKS</span>}</div><span className="dropdown" aria-hidden="true">▾</span></div>}
        {active.name === 'Decks' ? <section className="deck-preview" aria-labelledby="empty-title">
          <h2 id="empty-title">Layout preview · no saved decks</h2>
          <div className="deck-grid" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <div className={`deck-tile tile-${index}`} key={index}><div className="deck-caption"><strong>Deck artwork</strong><span>Commander</span></div><div className="mana-placeholders"><i /><i /></div></div>)}</div>
          <p>Illustrative placeholders. Your decks and card artwork will appear here when deck building is available.</p>
        </section> : <section className="empty-state" aria-labelledby="empty-title">
          <div className="empty-icon"><Icon name={active.icon} /></div>
          <h2 id="empty-title">{active.title}</h2><p>{active.text}</p>
        </section>}
        {active.name === 'Settings' && <section className="settings-info">
          <h2>Install ManaKeep</h2><p>On iPhone, open this app in Safari, tap Share, then Add to Home Screen. Open it once while online before trying it offline.</p>
          <h2>About</h2><p>ManaKeep is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.</p>
          <p>Card data and images will be provided by <a href="https://scryfall.com">Scryfall</a>. ManaKeep is not affiliated with Scryfall.</p>
        </section>}

      </main>
    </div>
  )
}
