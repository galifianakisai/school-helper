const library = BOOKS.flatMap((b, i) =>
    b.cards.map((c) => ({ ...c, book: i })),
  ),
  indexText = library.map((c) => norm(JSON.stringify(c)));
let bi = -1,
  bq = "",
  category = 0,
  ci = 0,
  flash = 0,
  query = "",
  mode = 0,
  response = "",
  graph = "",
  solutionId = "",
  attempt = "";
function books() {
  return (
    "<h1>Учебники</h1><small>Прочитано " +
    Object.values(db.read).filter(Boolean).length +
    " из " +
    library.length +
    '</small><progress max="' +
    library.length +
    '" value="' +
    Object.values(db.read).filter(Boolean).length +
    '"></progress><select onchange="bi=+this.value;bookRefresh()"><option value="-1">Все учебники</option>' +
    BOOKS.map(
      (b, i) =>
        '<option value="' +
        i +
        '" ' +
        (bi === i ? "selected" : "") +
        ">" +
        esc(b.name) +
        "</option>",
    ).join("") +
    '</select><input placeholder="Номер, название, дата или термин" value="' +
    esc(bq) +
    '" oninput="bq=this.value;bookRefresh()">' +
    choices(
      ["Все", "Закладки", "Не прочитано"],
      category,
      (i) => "category=" + i + ";draw()",
    ) +
    '<div id="list">' +
    bookList() +
    "</div>"
  );
}
function bookRefresh() {
  $("list").innerHTML = bookList();
}
function numberMatch(num, s) {
  const bounds = String(num).split(/[–—-]/).map(Number);
  return +s >= bounds[0] && +s <= bounds[bounds.length - 1];
}
function bookList() {
  let s = norm(bq).replace(/^§\s*/, "");
  return (
    library
      .map((c, i) =>
        (bi === -1 || bi === c.book) &&
        [true, db.stars[i], !db.read[i]][category] &&
        (/^\d+$/.test(s) && s.length < 3
          ? numberMatch(c.num, s)
          : indexText[i].includes(s))
          ? btn(
              '<small class="mint">' +
                (db.stars[i] ? "★ " : "") +
                esc(BOOKS[c.book].name) +
                (db.read[i] ? " ✓" : "") +
                "</small><br>§ " +
                esc(c.num) +
                " · " +
                esc(c.title),
              "openChapter(" + i + ")",
              "book left wide",
            )
          : "",
      )
      .join("") || empty("Нет подходящих параграфов")
  );
}
function openChapter(i) {
  ci = i;
  sub = "chapter";
  flash = 0;
  draw();
}
function shortText(c) {
  return c.summary
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(" ");
}
function studyNotes(c) {
  const sections = [
    ["Даты и события", c.dates],
    ["Личности", c.people],
    ["Термины и определения", c.terms],
  ];
  return (
    "<h2>Главное к уроку</h2>" +
    sections
      .map(([label, entries], i) =>
        card(
          '<details class="notes"><summary>' +
            label +
            " <small> · " +
            entries.length +
            "</small></summary>" +
            (i === 0 &&
            c.book === 0 &&
            entries.some((s) => /^\d+ [а-я]+ /.test(s))
              ? '<p class="dim">Даты российских событий с указанием дня приведены по старому стилю.</p>'
              : "") +
            entries
              .map((s) => {
                const cut = s.indexOf(" — ");
                return (
                  '<div class="fact"><b>' +
                  esc(s.slice(0, cut)) +
                  "</b><br>" +
                  esc(s.slice(cut + 3)) +
                  "</div>"
                );
              })
              .join("") +
            btn("Копировать раздел", "copyNotes(" + i + ")", "wide") +
            "</details>",
        ),
      )
      .join("")
  );
}
function copyNotes(i) {
  const c = library[ci];
  copyText(
    "§ " +
      c.num +
      ". " +
      c.title +
      "\n" +
      ["Даты и события", "Личности", "Термины и определения"][i] +
      "\n\n" +
      [c.dates, c.people, c.terms][i].join("\n\n"),
  );
}
function chapter() {
  let c = library[ci],
    sentences = c.summary
      .split(/[.!?]\s+/)
      .filter((s) => s.length > 45 && s.length < 350),
    cards = sentences
      .map((s) => {
        let words = s.match(/[а-яёА-ЯЁ]{7,}/g) || [];
        let w = words.sort((a, b) => b.length - a.length)[0];
        return w ? [s.replace(w, "_____"), w] : null;
      })
      .filter(Boolean);
  let a = cards[flash];
  return (
    "<small>" +
    esc(BOOKS[c.book].name) +
    " · с. " +
    c.start +
    "–" +
    c.end +
    "</small><h1>§ " +
    esc(c.num) +
    ". " +
    esc(c.title) +
    "</h1>" +
    row(
      btn(
        db.stars[ci] ? "★ В закладках" : "☆ В закладки",
        "db.stars[ci]=!db.stars[ci];save();draw(true)",
      ) +
        btn(
          db.read[ci] ? "✓ Прочитано" : "Отметить прочитанным",
          "db.read[ci]=!db.read[ci];save();draw(true)",
        ),
    ) +
    card(
      "<b>" +
        esc(c.question) +
        "</b><p>" +
        (c.answer === "Ответ не подготовлен." ? "" : esc(c.answer)) +
        "</p>" +
        btn("Поиск по теме", 'query=library[ci].title;response="";go(3)'),
    ) +
    studyNotes(c) +
    (a
      ? card(
          "<small>ВСПОМНИТЕ СЛОВО · " +
            (flash + 1) +
            " / " +
            cards.length +
            "</small><p>" +
            esc(a[0]) +
            "</p><details><summary>Показать ответ</summary>" +
            esc(a[1]) +
            "</details>" +
            btn(
              "Другая карточка",
              "flash=(flash+1)%" + cards.length + ";draw(true)",
              "wide",
            ),
        )
      : "") +
    '<h2>Краткий пересказ</h2><p class="pre">' +
    esc(c.summary) +
    "</p>" +
    btn("Копировать пересказ", "copyText(library[ci].summary)", "wide") +
    (c.missing.length
      ? "<small>Неполный текст на страницах " +
        esc(c.missing.join(", ")) +
        "</small>"
      : "") +
    btn("К оглавлению", "back()", "wide")
  );
}
const round = (x) => Number(x.toPrecision(8)).toString().replace(".", ","),
  modes = [
    "Краткий ответ",
    "Подробное решение",
    "Объясни тему",
    "Проверь моё решение",
    "Подсказка",
  ];
function polynomial(s) {
  if (!s) return null;
  let parts = s.replace(/^([^-+])/, "+$1").match(/[+-][^+-]+/g),
    a = [0, 0, 0];
  if (!parts || parts.join("") !== s.replace(/^([^-+])/, "+$1")) return null;
  for (let term of parts) {
    let m = term.match(/^([+-])((?:\d+(?:\.\d+)?|\.\d+)?)(x(?:\^2)?)?$/);
    if (!m || !(m[2] || m[3])) return null;
    a[m[3] ? (m[3] === "x" ? 1 : 2) : 0] +=
      (m[1] === "-" ? -1 : 1) * Number(m[2] || 1);
  }
  return a;
}
function plot(a, b, c, roots) {
  let lim = Math.max(4, ...roots.map((x) => Math.abs(x) * 1.25)),
    f = (x) => a * x * x + b * x + c,
    top = Math.max(1, Math.abs(f(-lim)), Math.abs(f(lim)), Math.abs(c)) * 1.12;
  if (!Number.isFinite(top) || lim > 1e6) return "";
  let path = Array.from({ length: 201 }, (_, i) => {
    let x = ((i - 100) * lim) / 100;
    return (
      (i ? "L" : "M") +
      (160 + (140 * x) / lim) +
      "," +
      (104 - (85 * f(x)) / top)
    );
  }).join("");
  return (
    '<svg class="plot" viewBox="0 0 320 210"><path stroke="#719684" d="M8 104H312M160 6V201"/><path d="' +
    path +
    '" stroke="#86efac" stroke-width="2.5" fill="none"/><g fill="#defbea" font-size="12"><text x="169" y="13">y</text><text x="302" y="96">x</text><text x="145" y="119">0</text><text x="269" y="122">' +
    round(lim) +
    "</text>" +
    roots
      .map(
        (x) => '<circle r="4" cx="' + (160 + (140 * x) / lim) + '" cy="104"/>',
      )
      .join("") +
    "</g></svg>"
  );
}
function localAnswer(v) {
  graph = "";
  let eq = norm(v)
    .replace(/[х×−²]/g, (c) => ({ х: "x", "×": "*", "−": "-", "²": "^2" })[c])
    .replace(/\s/g, "")
    .replace(/,/g, ".")
    .replace(/(\d)\*x/g, "$1x")
    .split("=");
  if (eq.length === 2) {
    let l = polynomial(eq[0]),
      r = polynomial(eq[1]);
    if (l && r) {
      let [c, b, a] = l.map((n, i) => n - r[i]),
        D = b * b - 4 * a * c,
        roots = [],
        steps = "",
        answer = "";
      if (!Number.isFinite(D) || Math.max(...[a, b, c].map(Math.abs)) > 1e8)
        return "Слишком большие числа.";
      if (mode === 4)
        return a
          ? "Перенеси всё влево и посчитай дискриминант D = b² − 4ac."
          : "Собери члены с x слева, а числа справа.";
      if (mode === 2)
        return a
          ? "Квадратное уравнение имеет вид ax² + bx + c = 0. При D = b² − 4ac > 0 есть два корня, при D = 0 один, при D < 0 действительных корней нет. Корни равны (−b ± √D) / (2a)."
          : "Линейное уравнение сводится к bx + c = 0. Если b не равен нулю, раздели обе части на b после переноса числа c вправо.";
      if (a) {
        steps =
          "a = " +
          round(a) +
          ", b = " +
          round(b) +
          ", c = " +
          round(c) +
          "\nD = b² − 4ac = " +
          round(D) +
          "\n";
        if (D >= 0) {
          steps += "x = (−b ± √D) / (2a)\n";
          roots = [(-b + Math.sqrt(D)) / (2 * a)];
          if (D > 0) roots.push((-b - Math.sqrt(D)) / (2 * a));
        } else answer = "Действительных корней нет";
      } else if (b) {
        steps =
          round(b) +
          "x = " +
          round(-c) +
          "\nx = " +
          round(-c) +
          " / " +
          round(b) +
          "\n";
        roots = [-c / b];
      } else answer = c ? "Решений нет" : "Любое действительное число";
      if (mode === 3) {
        let x = Number(attempt.trim().replace(",", "."));
        if (!attempt.trim() || !Number.isFinite(x))
          return "Введите одно число для проверки корня.";
        return Math.abs(a * x * x + b * x + c) < 1e-6
          ? "Подстановка даёт равенство. Это корень."
          : "При подстановке разность частей равна " +
              round(a * x * x + b * x + c) +
              ". Проверь вычисления.";
      }
      graph = plot(a, b, c, roots);
      return (
        (mode === 1
          ? "Переносим всё влево и приводим подобные слагаемые.\n" + steps
          : "") +
        "Ответ • " +
        (answer || "x = " + roots.map(round).join(" или ")) +
        "\n\nГрафик разности левой и правой частей"
      );
    }
  }
  if (/^(?:№|упр|параграф|§|задача|стр)/i.test(v.trim()))
    return "Нужен сам текст упражнения. По одному номеру нельзя восстановить условие.";
  let words = norm(v).match(/[а-яёa-z0-9]{3,}/g) || [];
  words = words
    .filter(
      (w) =>
        ![
          "как",
          "что",
          "такое",
          "когда",
          "кто",
          "почему",
          "для",
          "это",
          "или",
          "объясни",
        ].includes(w),
    )
    .slice(0, 20);
  let hits = [];
  if (words.length)
    library.forEach((c, i) =>
      c.summary.split(/[.!?]\s+/).forEach((s) => {
        let n = norm(s),
          score = words.filter((w) => n.includes(w)).length;
        if (score) hits.push({ s, i, score });
      }),
    );
  let hit = hits.sort((a, b) => b.score - a.score)[0];
  if (!hit)
    return "Не нашёл совпадений. Введите линейное или квадратное уравнение с x либо ключевые слова из учебников.";
  let c = library[hit.i];
  return (
    "Фрагмент пересказа • " +
    BOOKS[c.book].name +
    " § " +
    c.num +
    "\n" +
    (mode === 1 ? c.summary : hit.s)
  );
}
function solveTask(id) {
  solutionId = id;
  query = db.tasks.find((x) => x.id === id).text;
  sub = "solve";
  mode = 0;
  response = graph = attempt = "";
  draw();
}
function solve() {
  return helper(true);
}
function helper(task = false) {
  return (
    "<h1>" +
    (task ? "Разбор задания" : "Помощник") +
    '</h1><p class="dim">Работает офлайн, без ИИ. Решает уравнения с x и ищет фрагменты в 77 параграфах. Режимы разбора доступны для уравнений.</p>' +
    choices(
      ["2x + 5 = 13", "x² − 4 = 0", "Правонарушение"],
      -1,
      (i) =>
        "query=['2x + 5 = 13','x² − 4 = 0','Правонарушение'][" +
        i +
        "];response=graph='';draw()",
    ) +
    area(query, "query=this.value;response=graph='';$('output').innerHTML=''") +
    "<select onchange=\"mode=+this.value;response=graph='';draw(true)\">" +
    modes
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '" ' +
          (mode === i ? "selected" : "") +
          ">" +
          s +
          "</option>",
      )
      .join("") +
    "</select>" +
    (mode === 3
      ? input("Проверить корень x", attempt, "attempt=this.value")
      : "") +
    btn("Разобрать", "runLocal()", "primary wide") +
    '<div id="output">' +
    (response
      ? card(
          '<div class="pre">' +
            esc(response) +
            "</div>" +
            graph +
            row(
              btn("Копировать", "copyText(response)") +
                (task ? btn("Сохранить к ДЗ", "attachAnswer()") : ""),
            ),
        )
      : "") +
    "</div>" +
    physics() +
    (task
      ? ""
      : title("История") +
        db.history
          .map(
            (h, i) =>
              '<details class="card"><summary>' +
              esc(h[0].slice(0, 90)) +
              '</summary><p class="pre">' +
              esc(h[1]) +
              "</p>" +
              btn("Копировать", "copyText(db.history[" + i + "][1])") +
              "</details>",
          )
          .join(""))
  );
}
function runLocal() {
  if (!query.trim()) return notice("Введите запрос");
  response = localAnswer(query);
  db.history.unshift([query, response]);
  db.history.length = Math.min(40, db.history.length);
  save();
  draw(true);
}
function attachAnswer() {
  let x = db.tasks.find((x) => x.id === solutionId),
    s = query + "\n" + response;
  if (!x.answers.includes(s)) x.answers.push(s);
  save();
  notice("Сохранено в задании");
}
function physics() {
  return (
    '<details class="card"><summary>Физика · равномерное движение</summary><p class="dim">Заполните две величины в СИ</p>' +
    ["Путь, м", "Скорость, м/с", "Время, с"]
      .map(
        (s, i) =>
          "<label>" + s + '<input id="p' + i + '" inputmode="decimal"></label>',
      )
      .join("") +
    btn("Рассчитать", "motion()") +
    '<p class="pre" id="motion"></p></details>'
  );
}
function motion() {
  let a = [0, 1, 2].map((i) =>
      $("p" + i)
        .value.trim()
        .replace(",", "."),
    ),
    k = a.indexOf(""),
    units = [" м", " м/с", " с"],
    names = ["s", "v", "t"];
  if (
    a.filter(Boolean).length !== 2 ||
    a.some((x) => x && !(+x > 0 && Number.isFinite(+x)))
  )
    return notice("Нужны два положительных числа");
  let [s, v, t] = a.map(Number),
    result = [v * t, s / t, s / v][k];
  $("motion").textContent =
    "Дано (СИ)\n" +
    a
      .map((x, i) => (x ? names[i] + " = " + x + units[i] : ""))
      .filter(Boolean)
      .join("\n") +
    "\nРешение\n" +
    ["s = vt", "v = s / t", "t = s / v"][k] +
    "\nОтвет • " +
    round(result) +
    units[k];
}
