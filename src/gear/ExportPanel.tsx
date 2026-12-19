import { useId, useRef, useState, type Ref } from 'react';
import { ArrowLeft, Download, Link } from 'lucide-react';
import { downloadGearPng } from './exportPng';
import { encodeShare, exportOptions, previewCard, readShare, type Card, type ExportOptions } from './exportShare';
import type { WorkspaceProps } from './workspace';
import './gear-export.css';

const defaults: ExportOptions = {
  name: true, gear: true, stats: true, consumables: true, silver: false, details: false, crystals: true,
};

function BuildCard({ card, articleRef, id }: { card: Card; articleRef?: Ref<HTMLElement>; id: string }) {
  return <article className="gear-export-card" ref={articleRef} aria-labelledby={id}>
    <header className="gear-export-card-header">
      <div className="gear-export-brand"><img src="/icon.svg" width={28} height={28} alt=""/>Chronically Cronline</div>
      <h2 id={id}>{card.title}</h2>
    </header>
    {card.stats.length > 0 && <div className="gear-export-stats" aria-label="Build stats">
      {[card.stats.slice(0, 3), card.stats.slice(3)].filter(group => group.length > 0).map((group, i) =>
        <dl key={i} className="gear-export-stat-row">
          {group.map(({ label, value }) =>
            <div key={label} className="gear-export-stat"><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>)}
    </div>}
    {card.sections.map(section => <section key={section.title} className="gear-export-section">
      <h3>{section.title}</h3>
      {section.rows.length
        ? <ul className="gear-export-rows">{section.rows.map(({ label, detail }, index) =>
          <li key={index}><strong>{label}</strong>{detail && <span>{detail}</span>}</li>)}</ul>
        : <p className="note">{section.empty}</p>}
    </section>)}
  </article>;
}

function SharedExport({ params }: { params: URLSearchParams }) {
  const titleId = useId();
  const links = params.getAll('share');
  const card = links.length === 1 ? readShare(links[0]) : null;
  return <div className="gear-export-shared stack">
    <div className="between">
      <p className="note">Read-only gear build</p>
      <a className="btn" href="#/gear"><ArrowLeft size={16}/> Open gear builder</a>
    </div>
    {card ? <BuildCard card={card} id={titleId}/> :
      <section className="panel stack">
        <h2>Share link unavailable</h2>
        <p className="note">This link is invalid or uses an unsupported version.</p>
      </section>}
  </div>;
}

function ExportEditor({ draft, builds, region }: WorkspaceProps) {
  const previewRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const [selected, setSelected] = useState('');
  const [options, setOptions] = useState(defaults);
  const [downloading, setDownloading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const saved = builds.find(build => build.name === selected);
  const build = saved ?? draft;
  const card = previewCard(build, region, options);
  const shareEnabled = options.gear || options.stats || options.silver || options.crystals || options.consumables;
  const pngEnabled = shareEnabled || Boolean(options.name && build.name.trim());

  function clearFeedback() {
    setFeedback('');
    setShareUrl('');
  }

  async function download() {
    if (!previewRef.current) return;
    setDownloading(true);
    clearFeedback();
    try {
      await downloadGearPng(card, previewRef.current);
      setFeedback('PNG download started.');
    } catch {
      setFeedback('Could not create the PNG. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  async function copyShare() {
    clearFeedback();
    const encoded = encodeShare(build, region, options);
    if (!encoded) {
      setFeedback('Could not create the link with these sections.');
      return;
    }
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '/gear?view=export&share=' + encoded;
    setShareUrl(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setFeedback('Share link copied.');
    } catch {
      setFeedback('Select and copy the share link below.');
    }
  }

  return <div className="gear-export">
    <div className="gear-export-layout">
      <section className="gear-export-controls panel stack" aria-label="Export settings">
        <h2>Export build</h2>
        <label className="field">Build
          <select value={saved?.name ?? ''} onChange={event => {
            setSelected(event.target.value);
            clearFeedback();
          }}>
            <option value="">{draft.name.trim() ? 'Current draft · ' + draft.name.trim() : 'Current draft'}</option>
            {builds.map(savedBuild => <option key={savedBuild.name} value={savedBuild.name}>{savedBuild.name}</option>)}
          </select>
        </label>
        <fieldset className="gear-export-options">
          <legend>Include in export</legend>
          {exportOptions.map(([key, label]) => {
            const unavailable = key === 'details' && !options.gear;
            return <label key={key} className={key === 'details' ? 'gear-export-dependent' : undefined}>
              <input type="checkbox" checked={!unavailable && options[key]} disabled={unavailable} onChange={event => {
                setOptions({ ...options, [key]: event.target.checked });
                clearFeedback();
              }}/>{label}
            </label>;
          })}
        </fieldset>
        <div className="gear-export-actions">
          <button type="button" className="btn primary" onClick={download} disabled={!pngEnabled || downloading}>
            <Download size={16}/>{downloading ? 'Creating PNG…' : 'Download PNG'}
          </button>
          <button type="button" className="btn" onClick={copyShare} disabled={!shareEnabled}>
            <Link size={16}/> Copy share link
          </button>
          <p className="note">Share links open a read-only build. Build names and custom labels are available in the PNG.</p>
          <p className="note" role="status">{feedback}</p>
          {shareUrl && <label className="field">Share link
            <input type="text" readOnly value={shareUrl} onFocus={event => event.currentTarget.select()}/>
          </label>}
        </div>
      </section>
      <div className="gear-export-preview">
        <p className="note">PNG preview</p>
        <BuildCard card={card} articleRef={previewRef} id={titleId}/>
      </div>
    </div>
  </div>;
}

export default function ExportPanel(props: WorkspaceProps) {
  return props.params.has('share') ? <SharedExport params={props.params}/> : <ExportEditor {...props}/>;
}
