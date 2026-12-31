// recent sales across the selected accounts, shown under the overview chart
const overview = left;
left = (tx) => {
  if (items.some((i) => i.uid === picked)) return overview(tx);
  const sales = items.flatMap((i) => i.all.map((t) => ({ t, i }))).sort((a, b) => b.t[1] - a.t[1]).slice(0, 12);
  const need = [...new Set(sales.map((s) => s.t[4]).filter((id) => id && !(id in faces)))];
  if (need.length) {
    need.forEach((id) => { faces[id] = ""; });
    thumbs(`users/avatar-headshot?userIds=${need}&size=48x48`, (id, url) => { faces[id] = url; }).then(render);
  }
  const rows = sales.map(({ t: [, at, r, who, uid], i }) => {
    const age = dayOf(at);
    return `<button class="buyer feed" data-a="item" data-v="${i.uid}"><img src="${esc(faces[uid] || "")}" alt=""><span class="cut">${esc(who)}<br><small>${esc(i.name)}</small></span><span class="date ${age <= 0 ? "g" : age <= 3 ? "o" : ""}">${shortDate(at)}</span><b>+${num(r)}</b></button>`;
  }).join("");
  return `${overview(tx)}<h3>${T.recent}</h3>${rows || `<small>${T.noSales}</small>`}`;
};
