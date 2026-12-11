const container = document.getElementById("publications");
const highlights = container.dataset.view === "highlights";
const size = highlights ? 3 : 25;

fetch(`https://inspirehep.net/api/literature?sort=mostrecent&size=${size}&fields=titles,authors,collaborations,arxiv_eprints,publication_info,earliest_date,document_type,refereed&q=a+Peter.Hurck.1`)
  .then(r => r.json())
  .then(data => {
    const recent = [];
    const groups = {
      preprint: [],
      refereed: [],
      conference: [],
      others: []
    };
    data.hits.hits.forEach(hit => {
      const m = hit.metadata;
      const category = m.document_type?.includes("conference paper")
        ? "conference"
        : m.refereed === true
          ? "refereed"
          : m.arxiv_eprints?.length
            ? "preprint"
            : "others";
      const title = m.titles?.[0]?.title ?? "Untitled";
      const year = m.earliest_date?.slice(0, 4) ?? "";
      const collaborations = m.collaborations?.map(c => c.value).join(", ");
      const authors = m.authors?.map(a => a.full_name).join("; ") ?? "";
      const authorCount = m.authors?.length ?? 0;
      const journal = m.publication_info?.[0]?.journal_title ?? "";
      const link = `https://inspirehep.net/literature/${hit.id}`;
      const conferenceRef = category === "conference"
        ? m.publication_info?.find(info => info.conference_record?.$ref)?.conference_record.$ref
        : null;
      const conferenceId = conferenceRef?.match(/^https:\/\/inspirehep\.net\/api\/conferences\/(\d+)\/?$/)?.[1];
      if (conferenceRef && !conferenceId) {
        console.error("Invalid INSPIRE conference reference:", conferenceRef);
      }
      const collaboration = collaborations ? `<div class="meta collaboration">${collaborations}</div>` : "";
      const authorList = authors
        ? highlights
          ? `<span class="meta authors">${authorCount > 3 ? `${m.authors[0].full_name} et al.` : authors}</span>`
          : `<details class="meta authors"><summary>Authors (${authorCount})</summary><div>${authors}</div></details>`
        : "";
      const card = `
        <li>
          <a class="publication-title" href="${link}" target="_blank" rel="noopener noreferrer">${title}</a>
          ${conferenceId ? `<div class="meta conference-name" data-conference-id="${conferenceId}">Loading conference...</div>` : ""}
          ${conferenceRef && !conferenceId ? `<div class="meta conference-name">Conference information unavailable.</div>` : ""}
          ${highlights
            ? `<div class="highlight-details">${collaboration}${authorList}${year ? `<span class="meta">${year}</span>` : ""}</div>`
            : `${collaboration}${authorList}`}
          ${!highlights || journal ? `<div class="publication-footer">
            <div class="meta publication-meta">${highlights ? journal : `${journal ? journal + " · " : ""}${year}`}</div>
            ${highlights ? "" : `<a class="inspire-link" href="${link}" target="_blank" rel="noopener noreferrer" aria-label="View on INSPIRE" title="View on INSPIRE">→</a>`}
          </div>` : ""}
        </li>`;
      groups[category].push(card);
      recent.push(card);
    });
    const labels = {
      preprint: "Pre-prints",
      refereed: "Journal articles",
      conference: "Conference contributions",
      others: "Others"
    };
    const sections = Object.entries(groups);
    const navigation = sections
      .map(([category]) => `<a href="#${category}">${labels[category]}</a>`)
      .join("");
    container.innerHTML = highlights ? `<ul>${recent.join("")}</ul>` : `
      <nav id="categories" class="section-nav" aria-label="Publication categories">${navigation}</nav>
      ${sections.map(([category, items]) =>
        `<section id="${category}"><h2>${labels[category]} (${items.length}) <a class="back-to-categories" href="#categories" aria-label="Back to publication categories" title="Back to publication categories">↑</a></h2><ul>${items.join("")}</ul></section>`
      ).join("")}`;
    const conferenceIds = new Set(
      [...container.querySelectorAll("[data-conference-id]")].map(element => element.dataset.conferenceId)
    );
    conferenceIds.forEach(id => {
      const elements = container.querySelectorAll(`[data-conference-id="${id}"]`);
      fetch(`https://inspirehep.net/api/conferences/${id}`)
        .then(response => {
          if (!response.ok) throw new Error(`INSPIRE returned ${response.status}`);
          return response.json();
        })
        .then(data => {
          const title = data.metadata?.titles?.[0]?.title;
          if (!title) throw new Error("Conference title is missing.");
          elements.forEach(element => { element.textContent = title; });
        })
        .catch(error => {
          console.error(`Could not load conference ${id}.`, error);
          elements.forEach(element => { element.textContent = "Conference information unavailable."; });
        });
    });
    const mathJaxReady = new Promise((resolve, reject) => {
      window.MathJax = {
        tex: { inlineMath: [["$", "$"], ["\\(", "\\)"]] },
        startup: { typeset: false }
      };
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js";
      script.onload = () => window.MathJax.startup.promise.then(resolve, reject);
      script.onerror = () => reject(new Error("Could not load MathJax."));
      document.head.appendChild(script);
    });
    mathJaxReady
      .then(() => window.MathJax.typesetPromise([container]))
      .catch(error => {
        console.error("Could not render publication math.", error);
        const message = document.createElement("p");
        message.textContent = "Mathematical notation could not be rendered.";
        container.prepend(message);
      });
  })
  .catch(() => {
    container.innerText = "Could not load publications.";
  });
