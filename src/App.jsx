import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry, themeQuartz } from "ag-grid-community";
import "@fontsource-variable/roboto";
import "./styles.css";

ModuleRegistry.registerModules([AllCommunityModule]);

/* ---------- Sample data (invented) ---------- */

const PLACES = "Alder Creek,Birch Hollow,Cedar Point,Dunmore,Eastvale,Fern Ridge,Granite Falls,Harbor Point,Iron Lake,Juniper,Kestrel Valley,Larkspur,Maple Grove,North Fork,Oak Prairie,Pine Bluff,Quarry Hill,Red Mesa,Silver Lake,Tamarack,Union Bay,Vista Ridge,Willow Bend,Yarrow,Zephyr Hills,Bell River,Copper Canyon,Drift Bay,Elk Meadow,Fox Run,Glen Arbor,High Plains,Indigo Bay,Jasper,Kingsford,Lone Tree,Mill Pond,Nettle Creek,Orchard Park,Stonebridge".split(",");
const KINDS = "Medical Center,Regional Hospital,Health System,Community Hospital,Surgical Center,Memorial Hospital,Physician Group,Children's Hospital".split(",");
const CITIES = "Fairview OH,Lakeside MI,Ashton NE,Brookdale PA,Milton WI,Clayton MO,Weston KS,Salem IN".split(",");
const DATES = ["2026-11-22", "2027-06-30", "2027-12-31", "2028-03-31"];
const TOTAL = 312;

const psa = new Map(); // PSA members by MID
const contract = []; // lines exactly as the contract shows them

function buildSampleData() {
  const member = (mid, name, city) => psa.set(mid, { mid, name, city });
  for (let i = 0; i < TOTAL; i++) {
    const k = (i * 37) % 320;
    const name = `${PLACES[k % 40]} ${KINDS[Math.floor(k / 40)]}`;
    const mid = String(140211 + i * 173);
    member(mid, name, CITIES[i % 8]);
    contract.push({ id: i, line: i + 1, name, mid, exp: DATES[i % 4] });
  }
  member("123456", "Bryan Health Limited", "Ashton NE");
  member("118329", "Baptist Health", "Clayton MO");
  member("118940", "Baptist Health Partners", "Weston KS");
  member("136904", "Cleveland Clinic", "Fairview OH");
  member("104418", "Mercy Health", "Lakeside MI");
  member("104652", "Mercy Health Partners", "Fairview OH");
  member("109077", "Mercy Health Surgical Center", "Milton WI");

  const set = (line, values) => Object.assign(contract[line - 1], values);
  set(4, { name: "Bryan Health", mid: "123456", exp: "2026-11-22" });
  set(9, { name: "Mercy Health", mid: "", exp: "2027-06-30" });
  set(15, { name: "Baptist Health", mid: "118392", exp: "2027-12-31" });
  set(22, { name: "Cleveland Clinic", mid: "136904", exp: "" });
  set(29, { mid: contract[200].mid }); // points at the wrong member
  set(41, { mid: "", exp: "" });
  set(63, { name: "Bryan Health", mid: "123456", exp: "2028-03-31" });

  // Spread the four issue types through the rest of the contract
  for (let line = 52, t = 0; line <= TOTAL; line += 9, t++) {
    if (line === 63) continue;
    const r = contract[line - 1];
    if (t % 8 === 4) psa.get(r.mid).name = `${r.name.split(" ").slice(0, 2).join(" ")} Health Network`;
    else if (t % 4 === 0) psa.get(r.mid).name = `${r.name.replace("Medical Center", "Med Ctr").replace("Hospital", "Hosp")} LLC`;
    else if (t % 4 === 1) r.mid = "";
    else if (t % 4 === 2) r.mid = r.mid.slice(0, 4) + r.mid[5] + r.mid[4] + (r.mid[4] === r.mid[5] ? "9" : "");
    else r.exp = "";
  }
  contract.forEach((r, i) => (r.page = i < 26 ? 1 : 2 + Math.floor((i - 26) / 32)));
}
buildSampleData();
const PAGES = contract[TOTAL - 1].page;

/* ---------- Rules ---------- */

// Names that differ only by an abbreviation or a legal ending count as the same
const ABBREVIATIONS = { hosp: "hospital", med: "medical", ctr: "center", cntr: "center", reg: "regional", comm: "community", mem: "memorial", sys: "system", grp: "group", st: "saint" };
const LEGAL_ENDINGS = new Set(["llc", "inc", "incorporated", "ltd", "limited", "corp", "corporation", "co"]);
function plainName(name) {
  const words = name.toLowerCase().replace(/&/g, " and ").replace(/[.,]/g, "").split(/\s+/).filter(Boolean).map((w) => ABBREVIATIONS[w] || w);
  while (words.length > 1 && LEGAL_ENDINGS.has(words.at(-1))) words.pop();
  return words.join(" ");
}
const same = (a, b) => plainName(a) === plainName(b);

function issues(r) {
  const found = [];
  const member = psa.get(r.mid);
  if (!r.mid) found.push("nomid");
  else if (!member) found.push("nf");
  else if (!r.accepted && !same(member.name, r.name)) found.push("name");
  if (!r.exp) found.push("noexp");
  return found;
}

const FIELD_ISSUES = { psa: ["name"], mid: ["nomid", "nf"], exp: ["noexp"] };
const FIELD_LABELS = { psa: "PSA name", mid: "MID", exp: "Expiration" };
const has = (r, field) => issues(r).some((i) => !field || FIELD_ISSUES[field].includes(i));
const firstIssue = (r) => ["mid", "psa", "exp"].find((f) => has(r, f));
// Version B shows one field: the filtered one, else the first with an issue, else the one just fixed
const shownField = (s, r) => (s.type && has(r, s.type) ? s.type : firstIssue(r) || s.fixed[r.id]);

const needsAttention = (s) => s.filter === "attn" && !s.q.trim();

function visibleRows(s) {
  const q = s.q.trim().toLowerCase();
  if (q) return s.recs.filter((r) => [r.name, r.mid, contract[r.id].mid, psa.get(r.mid)?.name || ""].some((t) => t.toLowerCase().includes(q)));
  if (s.filter === "all") return s.recs;
  return s.recs.filter((r) => r.id === s.sel || s.kept.has(r.id) || has(r, s.type));
}

const COMMON_WORDS = new Set("health medical center hospital system regional community memorial group physician surgical inc llc limited partners".split(" "));
function findMembers(r, query) {
  const q = query.trim().toLowerCase();
  const all = [...psa.values()];
  if (q) return all.filter((m) => m.name.toLowerCase().includes(q) || m.mid.startsWith(q)).slice(0, 6);
  const words = r.name.toLowerCase().split(" ");
  const score = (m) => {
    const w = m.name.toLowerCase().split(" ");
    return words.reduce((n, x) => n + (w.includes(x) ? (COMMON_WORDS.has(x) ? 0.3 : 2) : 0), -w.length * 0.05);
  };
  const similar = all.filter((m) => m.mid !== r.mid && score(m) > 1.5).sort((a, b) => score(b) - score(a)).slice(0, 5);
  return psa.has(r.mid) ? [psa.get(r.mid), ...similar] : similar;
}

/* ---------- Dates ---------- */

const showDate = (iso) => (iso ? `${iso.slice(5, 7)}/${iso.slice(8)}/${iso.slice(0, 4)}` : "");
function maskDate(text) {
  const d = text.replace(/\D/g, "").slice(0, 8);
  return d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
}
function toIso(text) {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(text);
  if (!m) return "";
  const d = new Date(Date.UTC(+m[3], m[1] - 1, +m[2]));
  return d.getUTCMonth() === m[1] - 1 && d.getUTCDate() === +m[2] ? `${m[3]}-${m[1]}-${m[2]}` : "";
}

/* ---------- Table cells ---------- */

const Exclusions = createContext(null);
const useExclusions = () => useContext(Exclusions);

function Differences({ from, to }) {
  const words = new Set(from.toLowerCase().split(" "));
  return to.split(" ").map((w, i) => (
    <span key={i}>
      {i > 0 && " "}
      {words.has(w.toLowerCase()) ? w : <mark>{w}</mark>}
    </span>
  ));
}

function FieldValue({ r, field }) {
  const { s } = useExclusions();
  const member = psa.get(r.mid);
  if (field === "psa") return has(r, "psa") ? <span className="warn"><Differences from={r.name} to={member.name} /></span> : member?.name || "";
  if (field === "mid") return has(r, "mid") ? <span className="warn">{r.mid ? `${r.mid} not in PSA` : "Missing"}</span> : r.mid;
  if (s.drafts[r.id]) return <>{showDate(s.drafts[r.id])} <span className="quiet">unsaved</span></>;
  return r.exp ? showDate(r.exp) : <span className="warn">Missing</span>;
}

const NameCell = ({ data: r }) => <span className={issues(r).length ? "strong" : ""} title={r.name}>{r.name}</span>;
const FieldCell = ({ data: r, field }) => <span title={field === "psa" ? psa.get(r.mid)?.name : undefined}><FieldValue r={r} field={field} /></span>;

function IssueCell({ data: r }) {
  const { s } = useExclusions();
  const field = shownField(s, r);
  const more = issues(r).length - 1;
  return field ? <span>{FIELD_LABELS[field]}{more > 0 && <span className="quiet"> +{more}</span>}</span> : null;
}

function InputCell({ data: r }) {
  const { s } = useExclusions();
  const field = shownField(s, r);
  if (!field) return <span className="quiet">No issues</span>;
  return <span className={`box ${issues(r).length ? "bad" : ""}`} title={field === "psa" ? psa.get(r.mid)?.name : undefined}><FieldValue r={r} field={field} /></span>;
}

// Column title with a button that shows only the exclusions with that type of issue
function ColumnHeader({ displayName, filters = [] }) {
  const { s, toggleType } = useExclusions();
  return (
    <div className="head">
      <span>{displayName}</span>
      <div>
        {filters.map(([field, label]) => {
          const count = s.recs.filter((r) => has(r, field)).length;
          const on = needsAttention(s) && s.type === field;
          return (
            <button key={field} data-type={field} aria-pressed={on} disabled={!count && !on} title={on ? "Show all types" : `Show only ${FIELD_LABELS[field]} issues`} onClick={() => toggleType(field)}>
              {label} {count}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Cell editors ---------- */

// Enter saves, Escape cancels, clicking away keeps the date as an unsaved edit
function DateEditor({ data: r, eventKey }) {
  const { s, setDraft, saveDate, closeEditor } = useExclusions();
  const typed = eventKey?.length === 1 ? eventKey : null;
  const [text, setText] = useState(typed ? maskDate(typed) : showDate(s.drafts[r.id] || r.exp));
  const [invalid, setInvalid] = useState(false);
  const input = useRef(null);
  useEffect(() => {
    input.current.focus({ preventScroll: true });
    if (!typed) input.current.select();
  }, []);

  const onChange = (e) => {
    const next = maskDate(e.target.value);
    setText(next);
    setInvalid(false);
    setDraft(r.id, toIso(next));
  };
  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      setDraft(r.id, "");
      closeEditor();
    }
    if (e.key !== "Enter" || e.repeat) return;
    const iso = toIso(text);
    if (!iso) setInvalid(true);
    else if (iso === r.exp) closeEditor();
    else saveDate(r, iso);
  };
  return <input ref={input} className={`ed-date ${invalid ? "no" : ""}`} value={text} onChange={onChange} onKeyDown={onKeyDown} placeholder="mm/dd/yyyy" inputMode="numeric" autoComplete="off" aria-label="Expiration date, month day year" aria-invalid={invalid} />;
}

// PSA name and MID both search PSA. Choosing a member saves it; choosing the current one accepts its name.
function MemberEditor({ data: r, eventKey }) {
  const { saveMember, closeEditor } = useExclusions();
  const [query, setQuery] = useState(eventKey?.length === 1 ? eventKey : "");
  const box = useRef(null);
  const members = findMembers(r, query);
  useEffect(() => box.current.querySelector("input").focus({ preventScroll: true }), []);

  const onKeyDown = (e) => {
    const input = box.current.querySelector("input");
    if (e.key === "Escape") closeEditor();
    if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      if (!e.repeat && members[0]) saveMember(r, members[0]);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const stops = [input, ...box.current.querySelectorAll("button")];
      const next = stops.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
      stops[Math.max(0, Math.min(stops.length - 1, next))].focus();
    }
  };
  return (
    <div className="pop" ref={box} onKeyDown={onKeyDown}>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search PSA by name or MID" aria-label="Search PSA by name or MID" autoComplete="off" />
      {members.map((m, i) => (
        <button key={m.mid} className={i ? "" : "top"} onClick={(e) => saveMember(r, m, e.detail > 0)}>
          <b><Differences from={r.name} to={m.name} /></b>
          <small>{m.mid === r.mid ? "Current" : m.city}</small>
          <span className="num">{m.mid}</span>
        </button>
      ))}
      {!members.length && <p>{query ? `No PSA member matches “${query}”.` : "No similar names. Type a name or MID."}</p>}
    </div>
  );
}

/* ---------- Table ---------- */

const theme = themeQuartz.withParams({
  fontFamily: "'Roboto Variable', Roboto, Arial, sans-serif", fontSize: 13, rowHeight: 32, headerHeight: 62, cellHorizontalPadding: 8,
  accentColor: "#1c3f2e", selectedRowBackgroundColor: "#dff2e7", rowHoverColor: "#f7faf8", headerBackgroundColor: "#ffffff", headerTextColor: "#5c6660",
  headerFontWeight: 400, borderColor: "#e4e8e5", wrapperBorder: false, wrapperBorderRadius: 0,
});
const defaultColDef = {
  sortable: false, suppressMovable: true, headerComponent: ColumnHeader,
  suppressKeyboardEvent: (p) => p.editing && p.event.key !== "Tab", // the editors handle their own keys
};
const rowSelection = { mode: "singleRow", checkboxes: false, enableClickSelection: false };
const getRowId = (p) => String(p.data.id);
const dateEditor = { component: DateEditor };
const memberEditor = { component: MemberEditor, popup: true };

// `live` holds the current state, so the grid can read it when an edit starts
function makeColumns(version, live, lock) {
  const unlocked = () => performance.now() > lock.current;
  const name = { colId: "cn", headerName: "Contract name", valueGetter: (p) => p.data.name + issues(p.data), cellRenderer: NameCell, flex: 1, minWidth: 120 };
  const editable = (field, size) => ({
    colId: field, headerName: FIELD_LABELS[field], ...size,
    headerComponentParams: { filters: [[field, "Only issues"]] },
    valueGetter: (p) => `${field === "exp" ? p.data.exp : p.data.mid} ${has(p.data, field)}`,
    cellRenderer: FieldCell, cellRendererParams: { field },
    cellClass: "ed", cellClassRules: { bad: (p) => has(p.data, field) },
    editable: unlocked, cellEditorSelector: () => (field === "exp" ? dateEditor : memberEditor),
  });
  if (version === "a") return [name, editable("psa", { flex: 1, minWidth: 120 }), editable("mid", { width: 150 }), editable("exp", { width: 134 })];
  const field = (p) => shownField(live.current, p.data);
  return [
    name,
    { colId: "fld", headerName: "Field to fix", valueGetter: (p) => p.data.mid + p.data.exp + issues(p.data), cellRenderer: IssueCell, width: 100 },
    {
      colId: "val", headerName: "Value", headerComponentParams: { filters: [["psa", "Name"], ["mid", "MID"], ["exp", "Date"]] },
      valueGetter: (p) => p.data.mid + p.data.exp + issues(p.data), cellRenderer: InputCell, cellClass: "val", flex: 1, minWidth: 170,
      singleClickEdit: true, editable: (p) => unlocked() && !!field(p), cellEditorSelector: (p) => (field(p) === "exp" ? dateEditor : memberEditor),
    },
  ];
}

/* ---------- Contract ---------- */

function Contract({ s, request, onSelect }) {
  const box = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [away, setAway] = useState(false);
  const line = () => box.current.querySelector("tr.sel");
  const top = (el) => el.getBoundingClientRect().top - box.current.getBoundingClientRect().top;

  const track = () => {
    const height = box.current.clientHeight;
    const papers = [...box.current.querySelectorAll(".paper")];
    setPage(Math.max(1, papers.filter((p) => top(p) <= height * 0.4).length));
    const el = line();
    setAway(!!el && (top(el) + el.offsetHeight <= 4 || top(el) >= height - 4));
  };
  const toSource = () => {
    if (line()) box.current.scrollTop += top(line()) - box.current.clientHeight * 0.4;
    track();
  };
  const toPage = (n) => (box.current.scrollTop += top(box.current.querySelectorAll(".paper")[n - 1]) - 12);
  useEffect(() => (request.source ? toSource() : track()), [request]);
  useEffect(toSource, [zoom]);

  const pages = useMemo(() => Array.from({ length: PAGES }, (_, i) => contract.filter((c) => c.page === i + 1)), []);
  const papers = useMemo(() => pages.map((lines, i) => (
    <article className="paper" key={i} style={{ zoom }}>
      {i === 0 && (
        <>
          <h2>EXHIBIT E</h2>
          <h2>GRANDFATHERED AND PRE-EXISTING MEMBERS</h2>
          <p>The Members listed below are excluded from this Agreement until the expiration date shown for each Member.</p>
        </>
      )}
      <table>
        <thead><tr><th>Line</th><th>Member Name</th><th>MID</th><th>Expiration</th></tr></thead>
        <tbody>
          {lines.map((c) => {
            const r = s.recs[c.id];
            const selected = c.id === s.sel;
            const hot = (field) => (selected && has(r, field) ? "hot" : "");
            return (
              <tr key={c.id} data-id={c.id} className={`${selected ? "sel" : ""} ${has(r) ? "iss" : ""}`} onClick={() => onSelect(c.id)}>
                <td>{c.line}</td><td className={hot("psa")}>{c.name}</td><td className={hot("mid")}>{c.mid}</td><td className={hot("exp")}>{showDate(c.exp)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <footer>Exhibit E, page {i + 1} of {PAGES}</footer>
    </article>
  )), [s.recs, s.sel, zoom]);

  return (
    <section className="doc" aria-label="Contract">
      <div className="bar">
        <button aria-label="Previous page" disabled={page === 1} onClick={() => toPage(page - 1)}>‹</button>
        <span>Page {page} of {PAGES}</span>
        <button aria-label="Next page" disabled={page === PAGES} onClick={() => toPage(page + 1)}>›</button>
        <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.75, zoom - 0.25))}>−</button>
        <span>{zoom * 100}%</span>
        <button aria-label="Zoom in" onClick={() => setZoom(Math.min(2, zoom + 0.25))}>+</button>
        {away && <button className="back" onClick={toSource}>Back to line {contract[s.sel].line}</button>}
      </div>
      <div id="pages" ref={box} tabIndex={0} aria-label="Contract pages" onScroll={track}>{papers}</div>
    </section>
  );
}

/* ---------- Screen ---------- */

function initialState() {
  const s = {
    recs: contract.map((c) => ({ id: c.id, name: c.name, mid: c.mid, exp: c.exp, accepted: false })),
    version: window.location.hash === "#b" ? "b" : "a",
    filter: "attn", type: "", q: "",
    sel: null, // selected exclusion
    kept: new Set(), // fixed rows stay in view until the filter changes
    drafts: {}, // dates typed but not saved
    fixed: {}, // last field fixed on each exclusion, for version B
    last: null, // last save, for Undo
    request: { focus: true, source: true }, // what to bring into view after this change
  };
  s.sel = visibleRows(s)[0].id;
  return s;
}

export default function App() {
  const [s, setS] = useState(initialState);
  const [width, setWidth] = useState(s.version === "b" ? 640 : 540);
  const live = useRef(s);
  live.current = s;
  const lock = useRef(0);
  const grid = useRef(null);
  const work = useRef(null);
  const api = () => grid.current?.api;

  const rows = useMemo(() => visibleRows(s), [s.recs, s.version, s.filter, s.type, s.q, s.sel, s.kept]);
  const columns = useMemo(() => makeColumns(s.version, live, lock), [s.version]);

  // Bring the selected exclusion into view in the table, and focus the cell to fix
  const show = () => {
    const node = s.sel != null && api()?.getRowNode(String(s.sel));
    if (!node) return;
    node.setSelected(true, true);
    if (s.request.row !== false) api().ensureNodeVisible(node, s.request.middle ? "middle" : null);
    if (s.request.focus) {
      const field = firstIssue(node.data) || api().getFocusedCell()?.column.getColId() || "cn";
      api().setFocusedCell(node.rowIndex, s.version === "b" ? "val" : field);
    }
    if (s.request.flash) api().flashCells({ rowNodes: [api().getRowNode(String(s.request.flash.id))].filter(Boolean), columns: s.request.flash.columns });
  };
  useEffect(show, [s.request]);

  /* Selecting never changes an exclusion */
  const select = (id, request) => setS((s) => ({ ...s, sel: id, request }));
  const onCellFocused = (e) => {
    const r = e.rowIndex != null && api().getDisplayedRowAtIndex(e.rowIndex)?.data;
    if (r && r.id !== live.current.sel) select(r.id, { source: true, row: false });
  };

  /* Saving applies at once, then moves on to the next exclusion that needs attention */
  const save = (r, change, text, columns) => {
    api().stopEditing(true);
    setS((s) => {
      const { [r.id]: _, ...drafts } = s.drafts;
      const next = {
        ...s, drafts, sel: r.id,
        recs: s.recs.map((x) => (x.id === r.id ? { ...x, ...change } : x)),
        kept: new Set(s.kept).add(r.id),
        fixed: { ...s.fixed, [r.id]: s.version === "b" ? shownField(s, r) : columns[0] },
        last: { before: s.recs[r.id], text },
      };
      const after = !issues(next.recs[r.id]).length && needsAttention(s) && next.recs.find((x) => x.id > r.id && has(x, s.type));
      if (after) next.sel = after.id;
      next.request = { focus: true, source: true, middle: !!after, flash: { id: r.id, columns: s.version === "b" ? ["val"] : columns } };
      return next;
    });
  };
  const saveDate = (r, exp) => save(r, { exp }, "Expiration saved", ["exp"]);
  const saveMember = (r, member, clicked) => {
    if (clicked) lock.current = performance.now() + 300; // ignore the second half of a double click
    save(r, { mid: member.mid, accepted: member.name !== r.name }, "PSA member saved", ["psa", "mid"]);
  };
  const undo = () => setS((s) => {
    const { before } = s.last;
    return { ...s, recs: s.recs.map((x) => (x.id === before.id ? before : x)), kept: new Set(s.kept).add(before.id), sel: before.id, last: null, request: { focus: true, source: true } };
  });

  const setDraft = (id, iso) => setS((s) => {
    const { [id]: _, ...drafts } = s.drafts;
    return { ...s, drafts: iso && iso !== s.recs[id].exp ? { ...drafts, [id]: iso } : drafts };
  });
  const closeEditor = () => {
    const cell = api().getFocusedCell();
    api().stopEditing(true);
    if (cell) api().setFocusedCell(cell.rowIndex, cell.column);
  };

  /* Filters */
  const refilter = (change) => {
    api().stopEditing(true);
    setS((s) => {
      const next = { ...s, ...change(s), kept: new Set(), request: { source: true, middle: true } };
      if (next.filter === "attn" && !next.q && !(next.sel != null && has(next.recs[next.sel], next.type))) {
        next.sel = null;
        next.sel = visibleRows(next)[0]?.id ?? null;
      }
      return next;
    });
  };
  const setFilter = (filter) => refilter(() => ({ filter, type: "" }));
  const toggleType = (type) => refilter((s) => ({ q: "", filter: "attn", type: needsAttention(s) && s.type === type ? "" : type }));
  const search = (q) => setS((s) => ({ ...s, q, kept: new Set(), request: q ? s.request : { source: true, middle: true } }));

  const setVersion = (version) => {
    api().stopEditing(true);
    window.history.replaceState(null, "", `#${version}`);
    setWidth(version === "b" ? 640 : 540);
    setS((s) => ({ ...s, version, request: { focus: true, source: true } }));
  };

  /* Resizing the contract */
  const resize = (x) => setWidth(Math.max(260, Math.min(work.current.clientWidth - 600, x)));
  const drag = (e) => e.currentTarget.hasPointerCapture(e.pointerId) && resize(e.clientX - work.current.getBoundingClientRect().left);

  const count = s.recs.filter((r) => has(r)).length;

  return (
    <Exclusions.Provider value={{ s, setDraft, saveDate, saveMember, closeEditor, toggleType }}>
      <div className="proto" role="group" aria-label="Prototype version">
        <span>Prototype</span>
        <button data-v="a" aria-pressed={s.version === "a"} onClick={() => setVersion("a")}>A: All four fields</button>
        <button data-v="b" aria-pressed={s.version === "b"} onClick={() => setVersion("b")}>B: Only the field to fix</button>
      </div>
      <div className="app">
        <nav aria-label="Main">
          <div className="logo">Vizient</div>
          <ul>
            {["Overview", "Contract Review", "Contract Exclusions", "Suppliers", "Reporting"].map((item) => (
              <li key={item} aria-current={item === "Contract Exclusions" ? "page" : undefined}>{item}</li>
            ))}
          </ul>
        </nav>
        <main>
          <header>
            <div>
              <h1>Contract Exclusions</h1>
              <p>Press Ganey · SV8347 · Exhibit E</p>
            </div>
            <span className="note" aria-live="polite">
              {s.last && <><span className="ok">{s.last.text}</span><button className="link" data-undo onClick={undo}>Undo</button></>}
            </span>
          </header>
          <div className="work" ref={work} style={{ gridTemplateColumns: `${width}px 7px minmax(0, 1fr)` }}>
            <Contract s={s} request={s.request} onSelect={(id) => select(id, {})} />
            <div
              className="split" role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Resize contract" title="Drag to resize the contract"
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={drag}
              onKeyDown={(e) => ({ ArrowLeft: () => resize(width - 40), ArrowRight: () => resize(width + 40) })[e.key]?.()}
            />
            <section className="list" aria-label="Exclusions">
              <div className="tools">
                <input id="q" type="search" value={s.q} onChange={(e) => search(e.target.value)} placeholder="Search name or MID" aria-label="Search member name or MID" />
                {s.q.trim() ? (
                  <span className="note">{rows.length} found in all {TOTAL}</span>
                ) : (
                  <div className="seg" role="group" aria-label="Show">
                    <button data-f="attn" aria-pressed={s.filter === "attn"} onClick={() => setFilter("attn")}>Needs attention ({count})</button>
                    <button data-f="all" aria-pressed={s.filter === "all"} onClick={() => setFilter("all")}>All ({TOTAL})</button>
                  </div>
                )}
              </div>
              <div id="rows">
                <AgGridReact
                  ref={grid} theme={theme} rowData={rows} columnDefs={columns} defaultColDef={defaultColDef} getRowId={getRowId}
                  rowSelection={rowSelection} popupParent={document.body} animateRows={false}
                  onGridReady={show} onCellFocused={onCellFocused} overlayNoRowsTemplate="<span>No exclusions to show.</span>"
                />
              </div>
            </section>
          </div>
        </main>
      </div>
    </Exclusions.Provider>
  );
}
