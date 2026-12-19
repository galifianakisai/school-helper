const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  norm = (s) => s.toLowerCase().replace(/ё/g, "е").trim(),
  pad = (n) => String(n).padStart(2, "0"),
  iso = (d) => d.toISOString().slice(0, 10),
  now = () => new Date(Date.now() + 10800000),
  today = () => iso(now()),
  date = (d) => new Date(d + "T12:00Z"),
  add = (d, n) => iso(new Date(+date(d) + 86400000 * n)),
  wd = (d) => (date(d).getUTCDay() + 6) % 7,
  days = [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье",
  ],
  fmt = (d) =>
    date(d).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: d.slice(0, 4) != today().slice(0, 4) ? "numeric" : undefined,
      timeZone: "UTC",
    }),
  tm = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60),
  minute = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
const db = JSON.parse(Device.load() || "null") || {
    week: initial,
    dates: {},
    tasks: [],
    stars: {},
    read: {},
    history: [],
  },
  rows = (d) => db.dates[d] || db.week[wd(d)],
  tasks = (d) => db.tasks.filter((x) => x.due === d),
  subjects = () => [
    ...new Set(
      [...initial.flat(), ...db.week.flat(), ...Object.values(db.dates).flat()]
        .map((r) => r[0])
        .concat(["Математика", "ОБЖ", "ИЗО", "Музыка"]),
    ),
  ];
let page = 0,
  sub = "",
  day = today(),
  weekly = false,
  filter = 0,
  q = "",
  fd = "",
  fs = "",
  draft = [],
  edit = [],
  temp = true,
  waiting = 0,
  timer,
  focusId = "",
  files = [],
  raw = "",
  last = today();
const paths = [
  "M3 10L12 3 21 10V21H15V14H9V21H3Z",
  "M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21",
  "M9 5H4V21H20V5H15M9 3H15V7H9ZM8 14L11 17 16 11",
  "M10 3L12 10 19 12 12 14 10 21 8 14 1 12 8 10ZM19 2V8M16 5H22",
  "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  "M4 6H20M4 12H20M4 18H20M8 4V8M16 10V14M10 16V20",
];
const icon = (i) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[i] +
    '"/></svg>',
  btn = (label, action, cl = "") =>
    '<button class="' +
    cl +
    '" onclick="' +
    esc(action) +
    '">' +
    label +
    "</button>",
  card = (s, c = "") => '<article class="' + c + '">' + s + "</article>",
  row = (s) => '<div class="row">' + s + "</div>",
  title = (s, a = "") => row('<h2 class="grow">' + s + "</h2>" + a),
  input = (name, val, on, type = "text") =>
    "<label>" +
    name +
    '<input type="' +
    type +
    '" value="' +
    esc(val) +
    '" oninput="' +
    esc(on) +
    '"></label>',
  area = (v, on) =>
    '<textarea oninput="' + esc(on) + '">' + esc(v) + "</textarea>",
  empty = (s) => card('<span class="dim">' + s + "</span>"),
  choices = (arr, n, fn) =>
    '<div class="chips">' +
    arr.map((x, i) => btn(x, fn(i), i === n ? "on" : "")).join("") +
    "</div>";
function save() {
  if (Device.save(JSON.stringify(db))) return true;
  notice("Ошибка записи. Проверьте свободную память.");
  return false;
}
function notice(s) {
  $("toast").hidden = false;
  $("toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3400);
}
function busy(n) {
  waiting += n;
  $("loading").hidden = !waiting;
}
function go(n) {
  if (waiting) return;
  if (
    sub === "import" &&
    !focusId &&
    n !== -1 &&
    (waiting ||
      ((raw || files.length || draft.length) &&
        !confirm("Закрыть без сохранения?")))
  )
    return;
  page = n;
  sub = "";
  if (n === 1) day = today();
  draw();
}
function back() {
  if (waiting) return true;
  if (sub === "import" && focusId) {
    sub = "";
    draw();
  } else if (sub === "chapter") {
    sub = "";
    draw();
  } else if (sub === "import" && draft.length && !focusId) {
    draft = [];
    draw();
  } else if (sub) go(page);
  else if (page) go(0);
  else return false;
  return true;
}
function draw(keep = false) {
  let y = window.scrollY || 0;
  $("head").innerHTML =
    (sub ? btn("← Назад", "back()", "link") : icon(4)) +
    '<span class="grow">School Helper</span>' +
    btn(icon(5), sub ? "back()" : "sub='settings';draw()", "link");
  $("nav").innerHTML = ["Главная", "Уроки", "Задания", "Помощник", "Учебники"]
    .map((x, i) => btn(icon(i) + x, "go(" + i + ")", page === i ? "on" : ""))
    .join("");
  $("root").innerHTML = (
    { settings, lessonEdit, import: importUI, chapter, solve }[sub] ||
    [home, schedule, homework, helper, books][page]
  )();
  window.scrollTo(0, keep ? y : 0);
}
function settings() {
  return (
    "<h1>Настройки</h1>" +
    card(
      '<label class="row"><input type="checkbox" ' +
        (db.big ? "checked" : "") +
        ' onchange="db.big=this.checked;save();size()">Крупный текст</label>Время • Москва, UTC+3',
    ) +
    card(
      "<b>На этом устройстве</b><p>Данные хранятся локально в браузере Telegram. Очистка данных браузера удалит записи. Для загрузки приложения и OCR нужен интернет.</p>Распознавание • Tesseract.js, Tesseract, русская модель (Apache 2.0), Leptonica.<p>School Helper 2.1 • Mini App</p>",
    ) +
    btn(
      "Очистить историю помощника",
      "if(confirm('Удалить историю?')){db.history=[];save();notice('История очищена')}",
      "red",
    )
  );
}
function size() {
  document.body.style.fontSize = db.big ? "19px" : "16px";
}
size();
function item(x) {
  return (
    '<div class="row"><input aria-label="Выполнено" type="checkbox" ' +
    (x.done ? "checked" : "") +
    " onchange=\"toggleTask('" +
    x.id +
    "')\">" +
    btn(
      '<small class="' +
        (!x.done && x.due < today() ? "red" : "mint") +
        '">' +
        esc(x.subject) +
        " · " +
        fmt(x.due) +
        '</small><br><span class="' +
        (x.done ? "done" : "") +
        '">' +
        esc(x.text.slice(0, 110)) +
        (x.text.length > 110 ? "…" : "") +
        "</span>",
      "openTask('" + x.id + "')",
      "grow link left",
    ) +
    "</div>"
  );
}
function toggleTask(id) {
  let x = db.tasks.find((x) => x.id === id);
  x.done = !x.done;
  save();
  draw(true);
}
function journal() {
  return btn("ЭлЖур ↗", "Device.journal()", "journal");
}
function hwActions(onDate = false) {
  return row(
    btn(
      "＋ Добавить ДЗ",
      onDate ? "startImport(day)" : "startImport()",
      "primary grow",
    ) + journal(),
  );
}
function home() {
  let d = today(),
    m = now().getUTCHours() * 60 + now().getUTCMinutes(),
    current = rows(d).find((r) => r[1] <= m && r[2] > m),
    next,
    nd = d;
  for (let n = 0; n < 366 && !next; n++) {
    nd = add(d, n);
    next = rows(nd).find((r) => n || r[1] > m);
  }
  let pending = db.tasks
      .filter((x) => !x.done)
      .sort((a, b) => a.due.localeCompare(b.due)),
    done = db.tasks.length - pending.length;
  return (
    '<small class="mint">' +
    days[wd(d)].toUpperCase() +
    " · " +
    fmt(d).toUpperCase() +
    "</small><h1>Мой день</h1>" +
    card(
      '<small class="mint">' +
        (current
          ? "СЕЙЧАС  •  " + tm(current[1]) + " – " + tm(current[2])
          : rows(d).length
            ? "СЕГОДНЯ"
            : "СВОБОДНЫЙ ДЕНЬ") +
        "</small><h1>" +
        esc(
          current
            ? current[0]
            : !rows(d).length
              ? "Выходной"
              : m < rows(d)[0][1]
                ? "Уроки ещё не начались"
                : nd === d
                  ? "Перемена"
                  : "Уроки закончились",
        ) +
        "</h1>" +
        (next
          ? '<div class="line"></div>Далее · ' +
            (nd !== d ? fmt(nd) + " · " : "") +
            tm(next[1]) +
            "<br><b>" +
            esc(next[0]) +
            "</b>"
          : ""),
      "hero",
    ) +
    hwActions() +
    btn(icon(3) + " Помощник", "go(3)", "wide") +
    title("Домашнее задание", btn("Все →", "go(2)", "link")) +
    card(
      (db.tasks.length
        ? "<small>Выполнено " +
          done +
          " из " +
          db.tasks.length +
          '</small><progress max="' +
          db.tasks.length +
          '" value="' +
          done +
          '"></progress>'
        : "") +
        (pending.slice(0, 3).map(item).join("") || "Нет заданий к выполнению"),
    ) +
    title("Уроки сегодня", btn("Неделя →", "weekly=true;go(1)", "link")) +
    lessons(d, false)
  );
}
function lessons(d, details = true) {
  let used = new Set(),
    h = rows(d)
      .map((r, i) => {
        let matches = tasks(d).filter(
          (x) => norm(x.subject) === norm(r[0]) && !used.has(x.id),
        );
        matches.forEach((x) => used.add(x.id));
        return (
          '<div class="lesson"><div class="time mint">' +
          tm(r[1]) +
          "<br><small>" +
          tm(r[2]) +
          '</small></div><div class="grow"><b>' +
          esc(r[0]) +
          "</b><br><small>" +
          esc([r[3] ? "Каб. " + r[3] : "", r[4]].filter(Boolean).join(" · ")) +
          "</small>" +
          (details ? matches.map(item).join("") : "") +
          "</div>" +
          (details ? btn("＋", "startImport(day," + i + ")", "link") : "") +
          "</div>"
        );
      })
      .join("");
  let other = tasks(d).filter((x) => !used.has(x.id));
  return card(
    (h || "Выходной") +
      (details && other.length
        ? "<h3>Другие задания на дату</h3>" + other.map(item).join("")
        : ""),
  );
}
function schedule() {
  let mon = add(day, -wd(day)),
    ds = days.map((_, i) => add(mon, i));
  return (
    "<h1>Расписание</h1>" +
    row(
      btn("‹", "day=add(day,-7);draw()") +
        '<b class="grow" style="text-align:center">' +
        fmt(mon) +
        " – " +
        fmt(ds[6]) +
        "</b>" +
        btn("›", "day=add(day,7);draw()"),
    ) +
    row(
      '<input type="date" value="' +
        day +
        '" onchange="if(this.value){day=this.value;draw()}">' +
        btn("Сегодня", "day=today();draw()"),
    ) +
    '<div class="days">' +
    ds
      .map((d, i) =>
        btn(
          days[i].slice(0, 1) +
            ["н", "т", "р", "т", "т", "б", "с"][i] +
            "<br>" +
            Number(d.slice(8)),
          "day='" + d + "';weekly=false;draw()",
          day === d ? "on" : "",
        ),
      )
      .join("") +
    "</div>" +
    choices(["День", "Неделя"], +weekly, (i) => "weekly=" + !!i + ";draw()") +
    (weekly
      ? ds
          .map((d) =>
            btn(
              "<b>" +
                days[wd(d)] +
                " · " +
                fmt(d) +
                "</b><br><small>" +
                (rows(d)
                  .map((r) => tm(r[1]) + " " + esc(r[0]))
                  .join("<br>") || "Выходной") +
                "<br>Заданий • " +
                tasks(d).length +
                "</small>",
              "day='" + d + "';weekly=false;draw()",
              "wide left",
            ),
          )
          .join("")
      : title(days[wd(day)], btn("Изменить", "changeDay(true)", "link")) +
        (db.dates[day] ? "<small>Изменено на эту дату</small>" : "") +
        lessons(day) +
        hwActions(true))
  );
}
function changeDay(one) {
  temp = one;
  edit = JSON.parse(JSON.stringify(one ? rows(day) : db.week[wd(day)]));
  sub = "lessonEdit";
  draw();
}
function lessonEdit() {
  return (
    "<h1>" +
    days[wd(day)] +
    "</h1>" +
    choices(
      [fmt(day), "Каждую неделю"],
      temp ? 0 : 1,
      (i) => "changeDay(" + !i + ")",
    ) +
    edit
      .map((r, i) =>
        card(
          row(
            '<b class="grow">Урок ' +
              (i + 1) +
              "</b>" +
              btn("Убрать", "edit.splice(" + i + ",1);draw(true)", "link red"),
          ) +
            input("Предмет", r[0], "edit[" + i + "][0]=this.value") +
            row(
              [1, 2]
                .map((n) =>
                  input(
                    n === 1 ? "Начало" : "Конец",
                    Number.isFinite(r[n]) ? tm(r[n]) : "",
                    "edit[" +
                      i +
                      "][" +
                      n +
                      "]=this.value?minute(this.value):NaN",
                    "time",
                  ),
                )
                .join(""),
            ) +
            input("Кабинет", r[3], "edit[" + i + "][3]=this.value") +
            input("Учитель", r[4], "edit[" + i + "][4]=this.value"),
        ),
      )
      .join("") +
    btn(
      "＋ Урок",
      "let n=edit.length?edit[edit.length-1][2]+10:510;edit.push(['',n,n+40]);draw(true)",
      "wide",
    ) +
    btn("Сделать выходным", "edit=[];draw()", "wide") +
    btn("Сохранить", "saveDay()", "wide primary") +
    (db.dates[day]
      ? btn(
          "Вернуть обычное расписание",
          "delete db.dates[day];save();sub='';draw()",
          "wide",
        )
      : "")
  );
}
function saveDay() {
  edit.sort((a, b) => a[1] - b[1]);
  if (
    edit.some(
      (r, i) =>
        !r[0].trim() ||
        !(r[1] >= 0 && r[2] > r[1] && r[2] < 1440) ||
        (i && edit[i - 1][2] > r[1]),
    )
  )
    return notice("Проверьте предметы и время уроков");
  if (temp) db.dates[day] = edit;
  else db.week[wd(day)] = edit;
  save();
  sub = "";
  draw();
}
setInterval(() => {
  if (last !== today()) {
    if (day === last) day = today();
    last = today();
  }
  if (!sub && page === 0) draw(true);
}, 30000);
function homework() {
  return (
    "<h1>Домашнее задание</h1>" +
    hwActions() +
    choices(
      ["Все", "Сегодня", "Завтра", "Впереди", "Просрочено", "Готово"],
      filter,
      (i) => "filter=" + i + ";refreshTasks()",
    ) +
    '<input placeholder="Найти задание" value="' +
    esc(q) +
    '" oninput="q=this.value;refreshTasks()">' +
    row(
      '<select onchange="fs=this.value;refreshTasks()"><option value="">Все предметы</option>' +
        [...new Set(db.tasks.map((x) => x.subject))]
          .map(
            (s) =>
              "<option " +
              (s === fs ? "selected" : "") +
              ">" +
              esc(s) +
              "</option>",
          )
          .join("") +
        '</select><input type="date" value="' +
        fd +
        '" onchange="fd=this.value;refreshTasks()">',
    ) +
    btn("Сбросить фильтры", "filter=0;q=fd=fs='';draw()", "link") +
    '<div id="results">' +
    results() +
    "</div>"
  );
}
function refreshTasks() {
  document
    .querySelectorAll(".chips button")
    .forEach((b, i) => b.classList.toggle("on", i === filter));
  $("results").innerHTML = results();
}
function results() {
  return (
    db.tasks
      .filter(
        (x) =>
          (!fs || x.subject === fs) &&
          (!fd || x.due === fd) &&
          norm(x.text + " " + x.subject + " " + x.note).includes(norm(q)) &&
          [
            true,
            x.due === today(),
            x.due === add(today(), 1),
            x.due > today() && !x.done,
            x.due < today() && !x.done,
            x.done,
          ][filter],
      )
      .sort((a, b) => a.due.localeCompare(b.due))
      .map((x) =>
        card(
          item(x) +
            row(
              btn("Открыть", "openTask('" + x.id + "')", "grow") +
                btn("Разобрать", "solveTask('" + x.id + "')", "grow"),
            ),
        ),
      )
      .join("") ||
    empty("Здесь пока нет заданий. Добавьте задание или измените фильтр.")
  );
}
function blank(subject = "", due = "", text = "") {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    subject,
    due,
    text,
    assigned: "",
    note: "",
    done: false,
    files: [],
    answers: [],
  };
}
let defaultDue = "",
  defaultSubject = "";
function startImport(d = "", i = -1) {
  defaultDue = d;
  defaultSubject = i < 0 ? "" : rows(d)[i][0];
  draft = [];
  raw = "";
  files = [];
  focusId = "";
  sub = "import";
  draw();
}
function openTask(id) {
  let x = db.tasks.find((x) => x.id === id);
  draft = [JSON.parse(JSON.stringify(x))];
  files = draft[0].files.slice();
  raw = "";
  focusId = id;
  sub = "import";
  draw();
}
function received(id, text) {
  if (sub !== "import") startImport();
  if (id) files.push(id);
  if (draft.length) {
    if (text) draft[0].text += "\n" + text;
  } else if (text) raw += (raw ? "\n" : "") + text;
  else if (id.endsWith(".jpg"))
    notice("Текст не найден. Заполните задание вручную.");
  draw(true);
}
function attachments() {
  return (
    '<div class="row wrap">' +
    files
      .map((id, i) =>
        row(
          btn(
            (id.endsWith(".pdf")
              ? "PDF"
              : id.endsWith(".txt")
                ? "Текст"
                : "Фото") +
              " " +
              (i + 1),
            "Device.view(files[" + i + "])",
          ) + btn("×", "files.splice(" + i + ",1);draw(true)", "link red"),
        ),
      )
      .join("") +
    "</div>"
  );
}
function parseHW(text) {
  let aliases = {
    англ: "Английский язык",
    "англ яз": "Английский язык",
    рус: "Русский язык",
    "рус яз": "Русский язык",
    "лит ра": "Литература",
    мат: "Математика",
    алг: "Алгебра",
    геом: "Геометрия",
    физ: "Физика",
    хим: "Химия",
    ист: "История",
    общ: "Обществознание",
    биол: "Биология",
    геогр: "География",
    инф: "Информатика",
    "физ ра": "Физкультура",
  };
  for (let s of subjects()) aliases[norm(s)] = s;
  let keys = Object.keys(aliases).sort((a, b) => b.length - a.length),
    out = [],
    current = null,
    d = defaultDue,
    subject = defaultSubject;
  let assigned = "";
  for (let line of text.split(/[\n;]+/)) {
    line = line.trim().replace(/^\d+[.)]\s+/, "");
    if (!line) continue;
    let match = line.match(
      /(?:^|\s)(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?=\D|$)/,
    );
    let normalized = norm(line).replace(/[.\-]/g, " ").replace(/\s+/g, " "),
      key = keys.find(
        (k) =>
          normalized.startsWith(k) &&
          !/[а-яa-z]/.test(normalized[k.length] || ""),
      );
    if (match && /задан[оа]|выдано/i.test(line)) {
      let v =
        (match[3].length === 2 ? "20" : "") +
        match[3] +
        "-" +
        pad(+match[2]) +
        "-" +
        pad(+match[1]);
      if (!isNaN(+date(v)) && iso(date(v)) === v) {
        assigned = v;
        if (current) current.assigned = v;
        if (!key) continue;
      }
    }
    if (
      current &&
      /^(комментарий|примечание|указания учителя)\s*:/i.test(line)
    ) {
      current.note = line.slice(line.indexOf(":") + 1).trim();
      continue;
    }
    if (match && !/задан[оа]|выдано/i.test(line)) {
      let candidate =
        (match[3].length === 2 ? "20" : "") +
        match[3] +
        "-" +
        pad(+match[2]) +
        "-" +
        pad(+match[1]);
      if (!isNaN(+date(candidate)) && iso(date(candidate)) === candidate) {
        d = candidate;
        if (!key && current && !current.due && /^к |^на |^срок/i.test(line)) {
          current.due = d;
          continue;
        }
        current = null;
        if (!key && /^(?:на |к |срок[: ]+)?[0-9./]+$/i.test(line)) {
          subject = defaultSubject;
          continue;
        }
      }
    }
    if (key) {
      subject = aliases[key];
      current = null;
      let count = key.split(" ").length;
      if (!key.includes("("))
        line = line
          .replace(new RegExp("^(?:[А-Яа-яЁё]+[. \\-]*){" + count + "}"), "")
          .replace(/^[:—\s]+/, "");
    }

    if (!current) {
      current = blank(subject, d, line);
      current.assigned = assigned;
      out.push(current);
    } else current.text += (current.text ? "\n" : "") + line;
  }
  for (let x of out) {
    let refs = x.text.match(
      /(?:№|упр(?:ажнение)?\.?|стр?\.|§|параграф)\s*\d+(?:[–—,-]\s*\d+)*/gi,
    );
    x.refs = refs ? refs.join(" · ") : "";
  }
  return out.length ? out : [blank(defaultSubject, defaultDue, text)];
}
function importUI() {
  let pick = row(
    btn("Фото и файлы", "Device.pick(false)", "grow") +
      btn("Камера", "Device.pick(true)", "grow"),
  );
  if (!draft.length)
    return (
      row('<h1 class="grow">Добавить ДЗ</h1>' + journal()) +
      card(
        '<b>Скриншоты или фото</b><p class="dim">Выберите до 8 файлов. Русский текст распознаётся на телефоне. PDF сохраняется как вложение.</p>' +
          pick +
          attachments(),
      ) +
      "<h2>Текст задания</h2>" +
      area(raw, "raw=this.value") +
      btn(
        "Разобрать и проверить",
        "if(!waiting){draft=parseHW(raw);draw()}else notice('Дождитесь распознавания')",
        "wide primary",
      ) +
      btn(
        "Заполнить вручную",
        "if(!waiting){draft=[blank(defaultSubject,defaultDue,raw)];draw()}",
        "wide",
      )
    );
  return (
    "<h1>" +
    (focusId ? "Задание" : "Проверьте задания") +
    '</h1><p class="dim">Уточните предмет и срок. Сверьте даты и номера с оригиналом. Знак § может распознаться как 8.</p><datalist id="subs">' +
    subjects()
      .map((s) => '<option value="' + esc(s) + '">')
      .join("") +
    "</datalist>" +
    attachments() +
    (focusId ? pick : "") +
    draft
      .map((x, i) => {
        let p = "draft[" + i + "].";
        return card(
          (focusId
            ? ""
            : row(
                '<b class="grow">Задание ' +
                  (i + 1) +
                  "</b>" +
                  btn(
                    "Убрать",
                    "draft.splice(" + i + ",1);draw(true)",
                    "link red",
                  ),
              )) +
            input("Предмет", x.subject, p + "subject=this.value").replace(
              "<input",
              '<input list="subs"',
            ) +
            (x.refs
              ? '<small class="mint">В тексте • ' + esc(x.refs) + "</small>"
              : "") +
            "<label>Что сделать" +
            area(x.text, p + "text=this.value") +
            "</label>" +
            input("На какую дату", x.due, p + "due=this.value", "date") +
            input(
              "Когда задали · необязательно",
              x.assigned,
              p + "assigned=this.value",
              "date",
            ) +
            input("Комментарий учителя", x.note, p + "note=this.value") +
            (focusId
              ? '<label class="row"><input type="checkbox" ' +
                (x.done ? "checked" : "") +
                ' onchange="draft[0].done=this.checked">Выполнено</label>'
              : ""),
        );
      })
      .join("") +
    (focusId
      ? ""
      : btn(
          "＋ Ещё задание",
          "draft.push(blank('',defaultDue));draw(true)",
          "wide",
        )) +
    btn("Сохранить", "commitTasks()", "wide primary") +
    (focusId
      ? btn(
          "Разобрать задание",
          "if(commitTasks())solveTask(focusId)",
          "wide",
        ) +
        btn("Напомнить через календарь", "remind()", "wide") +
        btn(
          "Удалить задание",
          "if(confirm('Удалить задание?')){db.tasks=db.tasks.filter(x=>x.id!==focusId);save();sub='';draw()}",
          "wide red",
        ) +
        draft[0].answers
          .map((a, i) =>
            card(
              '<div class="pre">' +
                esc(a) +
                "</div>" +
                btn("Копировать", "copyText(draft[0].answers[" + i + "])"),
            ),
          )
          .join("")
      : "")
  );
}
function remind() {
  let x = draft[0];
  if (!x.due) return notice("Укажите срок");
  Device.reminder(
    x.subject + " • " + x.text.slice(0, 100),
    +new Date(add(x.due, -1) + "T18:00:00+03:00"),
  );
}
function commitTasks() {
  if (waiting) return notice("Дождитесь распознавания");
  let keys = new Set(db.tasks.filter((x) => x.id !== focusId).map(signature));
  for (let x of draft) {
    x.subject = x.subject.trim();
    x.text = x.text.trim();
    if (!x.subject || !x.due || !x.text)
      return notice("Укажите предмет, задание и срок");
    if (keys.has(signature(x)))
      return notice("Такое задание уже есть. Уберите повтор.");
    keys.add(signature(x));
    x.files = files.slice();
  }
  let old = db.tasks;
  db.tasks = db.tasks.filter((x) => x.id !== focusId).concat(draft);
  if (!save()) {
    db.tasks = old;
    return false;
  }
  sub = "";
  fs = fd = q = "";
  filter = 0;
  draw();
  notice("Сохранено");
  return true;
}
function signature(x) {
  return norm(x.subject + x.due + x.text).replace(/\s+/g, "");
}
function copyText(s) {
  Device.copy(s);
}
