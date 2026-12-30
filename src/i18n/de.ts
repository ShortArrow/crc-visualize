import type { Messages } from "./ja";

/** German UI text. */
export const de: Messages = {
  pages: {
    visualizer: "Visualisierung",
    names: "Namensregeln",
    narrow: "Eingrenzen",
    cyclic: "Zyklisch",
    redundancy: "Redundanz",
    check: "Prüfung",
    equivalence: "Äquivalenzen",
    table: "Tabelle",
    estimate: "Schätzung",
  },
  workbench: {
    splitters: {
      sidebar: "Breite der Seitenleiste",
      panel: "Höhe des Diagramms und des Bereichs darunter",
      code: "Breite von Pseudocode und Verlauf",
    },
    sidebarToggle: "Seitenleiste ein-/ausblenden (Ctrl+B)",
    sidebarLabel: "Optionen",
    language: "Sprache",
    privacy: "Datenschutz",
    explanation: "Erläuterung",
  },
  settings: {
    heading: "Einstellungen",
    invalid: "Die Einstellungen enthalten Fehler. Korrigiere die rot markierten Felder.",
    invalidStatus: "Ungültige Einstellungen",
  },
  badges: { base: "Basis", element: "Element", order: "Bytereihenfolge" },
  compare: {
    cardTitle: "Mit Werten aus deinem Code vergleichen",
    heading: "Vergleich",
    yours: "deins",
    computed: "berechnet",
    matches: "stimmt",
    firstDiff: "erster Unterschied",
    rightShift: "verglichen, wie ein Rechtsschieben das Register hält",
    byte: "Byte",
    bit: "Bit",
    none: "Keine Voreinstellung stimmt",
    notations: {
      reversed: "würde in umgekehrter Schreibweise stimmen",
      koopman: "würde in Koopman-Schreibweise stimmen",
      full: "würde in der Schreibweise mit x^width stimmen",
    },
    hints: {
      order: "würde stimmen, wenn die Bytes in umgekehrter Reihenfolge gelesen würden",
      reflect: "würde stimmen, wenn die Bits in width Bits gespiegelt würden",
      xorout: "würde stimmen, wenn mit xorout XOR-verknüpft würde",
      ones: "würde stimmen, wenn mit lauter Einsen XOR-verknüpft würde",
      "order+xorout": "würde stimmen, wenn die Bytes in umgekehrter Reihenfolge gelesen und dann mit xorout XOR-verknüpft würden",
      "order+ones":
        "würde stimmen, wenn die Bytes in umgekehrter Reihenfolge gelesen und dann mit lauter Einsen XOR-verknüpft würden",
      "reflect+xorout": "würde stimmen, wenn die Bits in width Bits gespiegelt und dann mit xorout XOR-verknüpft würden",
      "reflect+ones": "würde stimmen, wenn die Bits in width Bits gespiegelt und dann mit lauter Einsen XOR-verknüpft würden",
    },
    rangeHint: (by: number) => `würde stimmen, wenn der CRC-Bereich ${Math.abs(by)} Byte ${by < 0 ? "früher" : "später"} endete`,
    rowHint: { before: "würde mit der vorigen Zeile stimmen", after: "würde mit der nächsten Zeile stimmen" },
    presetHint: (names: string) => `würde stimmen, wenn mit ${names} berechnet`,
    readAs: {
      one: "Eine Zahl, als CRC selbst gelesen; Element- und Byte-Reihenfolge-Badges werden nicht verwendet",
      bytes: (bits: number, count: number, element: "be" | "le" | undefined, bytes: string, order: "be" | "le", value: string) =>
        `${count} Zahlen zu ${bits} Bit${element ? `, jeweils ${element === "le" ? "niederwertiges" : "höchstwertiges"} Byte zuerst` : ""}: ${bytes} → mit ${order === "le" ? "niederwertigem" : "höchstwertigem"} Byte zuerst gelesen: ${value}`,
    },
    forms: {
      asIs: "unverändert",
      reversed: "in width Bit umgekehrt, wie eine Rechtsschiebe-Implementierung es schreibt",
      neither: (asIs: string, reversed: string) => `keines von beiden: unverändert ${asIs}, umgekehrt ${reversed}`,
    },
    table: {
      left: "stimmt mit Tabelle T für Linksschieben überein",
      right: "stimmt mit Tabelle T für Rechtsschieben überein",
      closest: (shift: "left" | "right", index: string) =>
        shift === "left"
          ? `am nächsten an Tabelle T für Linksschieben; erster Unterschied bei Index ${index}`
          : `am nächsten an Tabelle T für Rechtsschieben; erster Unterschied bei Index ${index}`,
    },
    placeholders: {
      table: "z. B. 0x0000, 0x1021, 0x2042, …",
      init: "z. B. 0x0000",
      crc: "z. B. 0x31C3 oder 31 C3",
      log: "z. B. 0x2672, 0x20B5, 0x9752, …",
      received: "z. B. 31 32 33 34 35 36 37 38 39 31 C3",
      check: "z. B. 0x31C3",
      poly: "z. B. 0x1021",
      width: "z. B. 16 (leer: alle Breiten)",
    },
  },
  errors: {
    widthRange: "Gib eine ganze Zahl von 1 bis 64 ein",
    notHex: "Gib eine Hexadezimalzahl ein",
    badChar: "Nur Zahlen und Trennzeichen können gelesen werden",
    hexInDecimal: "0x ist nur zur Basis 16 erlaubt",
    oneValue: "Gib nur eine Zahl ein",
    crcBytes: (expected: number) => `Gib eine Zahl oder ${expected} Bytes ein`,
    logCount: (got: number, bytes: number, bits: number) =>
      `${got} Zahlen: erwartet ${bytes} oder ${bytes + 1} (eine pro Byte) oder ${bits} oder ${bits + 1} (eine pro Bit)`,
    byteLogCount: (got: number, bytes: number) =>
      `Gib ${bytes} Zahlen ein, eine nach jedem Byte, oder ${bytes + 1} ab dem crc vor dem ersten Byte (eingegeben: ${got})`,
    tableCount: (got: number) => `Gib 256 Zahlen in Indexreihenfolge ein (eingegeben: ${got})`,
    receivedShort: (bytes: number) => `Gib mindestens ${bytes} Bytes ein, den CRC eingeschlossen`,
    logCountBits: (got: number, bits: number) => `${got} Zahlen: erwartet ${bits} oder ${bits + 1} (eine pro Bit)`,
    at: (line: number, column: number) => ` (Zeile ${line}, Spalte ${column})`,
    tooWide: (width: number) => `Gib einen Wert ein, der in ${width} Bit passt`,
    tooWideWithTerm: (width: number, without: string) =>
      `Gib einen Wert ein, der in ${width} Bit passt. Ohne den Term x^${width} ist es ${without}`,
    zero: "0 ist nicht erlaubt",
    notBits: "Nur 0 und 1 verwenden",
    oddHex: "Gib zwei Ziffern pro Byte ein",
    tooLong: (max: number) => `Die Eingabe ist auf ${max} Bit begrenzt`,
    tooManyFrames: (max: number) => `Höchstens ${max} Rahmen (Zeilen)`,
    frameTooLong: (max: number) => `Ein Rahmen ist auf ${max} Bytes begrenzt`,
    refinBytes: "Mit refin ganze Bytes eingeben (Vielfache von 8 Bit)",
    notIndex: "Bytenummer als ganze Zahl ab 0 eingeben",
    outsideFrame: "Bereich oder CRC in der Eingabe passt nicht in den gewählten Rahmen",
  },
  controls: {
    first: "Anfang (Home)",
    prev: "Einen Schritt zurück (←)",
    playPause: "Abspielen / Pause (Space)",
    play: "Abspielen",
    pause: "Pause",
    next: "Einen Schritt vor (→)",
    last: "Ende (End)",
    loop: "Wiederholen (L)",
    speedMode: "Geschwindigkeitsmodus",
    auto: "Automatisch (anfangs langsam)",
    steady: "Gleichmäßig",
    rate: "Geschwindigkeitsfaktor",
  },
  visualizer: {
    hardware: "Hardware (LFSR)",
    zoom: { out: "Verkleinern", in: "Vergrößern", fit: "Einpassen (automatische Größe)" },
    panelTabs: "Code und Verlauf",
    legend: {
      xor: "⊕ = XOR (1, wenn die beiden Eingänge verschieden sind)",
      one: "rot = Wert 1",
      zero: "weiß = Wert 0",
      busy: "gelb = wird berechnet",
      crc: "grün = CRC",
      param: "cyan = fokussierter Parameter",
    },
    software: "Software",
    log: "Verlauf",
    inputBits: (cursor: number, total: number) => `Eingabebits (${cursor}/${total})`,
  },
  steps: {
    init: "Initialisierung",
    reflectIn: "Eingabebyte spiegeln (refin)",
    feedback: "Rückkopplungsbit berechnen",
    shift: "Schieben",
    xor: "XOR mit dem Polynom",
    reflectOut: "Ausgabe spiegeln (refout)",
    xorOut: "Abschließendes XOR (xorout)",
    done: "Fertig",
  },
  log: {
    views: { steps: "Schritte", perByte: "Pro Byte" },
    byteTable: { byte: "Byte", register: "Register", right: "Rechtsschieben" },
    byteNo: (n: number) => `Byte ${n}`,
    willXor: "feedback = 1, daher als Nächstes XOR mit poly",
    noXor: "feedback = 0, daher kein XOR",
    inputBit: (n: number) => `Eingabebit ${n}`,
    inputPlusCrc: "Eingabe + CRC",
    inHex: "hex",
    newest: "Neueste",
    oldest: "Älteste",
    xorNext: "XOR folgt",
    noXorNext: "kein XOR",
    byteFed: (n: number, entered: string, fed: string) => `Byte ${n}: ${entered} → gespiegelt, ${fed} wird eingegeben`,
    rows: { before: "vorher", reflected: "gespiegelt", result: "Ergebnis" },
    check: (hex: string, match: boolean) => `Prüfwert ${hex} ${match ? "stimmt überein" : "stimmt nicht überein"}`,
  },
  code: {
    pseudo: "Pseudocode",
    language: "Programmiersprache",
    refinOff: "wird nicht ausgeführt, da refin false ist",
    refoutOff: "wird nicht ausgeführt, da refout false ist",
    xoroutZero: "keine Änderung, da xorout 0 ist",
  },
  frames: {
    toEnd: "Ende",
    holdsCrc: "Die Eingabe enthält eine CRC",
    order: "Bytereihenfolge",
    orders: { be: "Höchstes Byte zuerst (BE)", le: "Niedrigstes Byte zuerst (LE)" },
    readAs: (from: number, to: number) =>
      from === to
        ? `Byte ${from} wird als CRC gelesen und mit der berechneten verglichen`
        : `Bytes ${from}–${to} werden als CRC gelesen und mit der berechneten verglichen`,
    pick: (i: number) => `Rahmen ${i} darstellen`,
    match: "Die berechnete CRC ist gleich der CRC in der Eingabe",
    mismatch: "Die berechnete CRC weicht von der CRC in der Eingabe ab",
    unfit: "Bereich passt nicht",
  },
  debug: {
    variables: "Variablen",
    breakpoints: "Haltepunkte",
    bitsRead: "gelesene Eingabebits",
    xorCount: "ausgeführte XORs",
    empty:
      "Links neben eine Zeilennummer im Code, auf ein Bit des Eingabestroms oder auf die Linie unter einem seiner Bytes drücken, um einen hinzuzufügen.",
    removeAll: "Alle entfernen",
    remove: "Entfernen",
    enabled: "Aktiv",
    hitCount: "Trefferanzahl (leer für jedes Mal)",
    hits: (n: number) => `${n}×`,
    byte: (k: number, hex: string) => `Byte ${k} (${hex})`,
    toggleLine: "Haltepunkt in dieser Zeile setzen oder entfernen",
    toggleByte: (k: number) => `Haltepunkt auf Byte ${k} setzen oder entfernen`,
    bit: (n: number, b: string) => `Bit ${n} (${b})`,
    toggleBit: (n: number) => `Haltepunkt auf Bit ${n} setzen oder entfernen`,
  },
  help: {
    idle: "Fahre mit der Maus über eine Einstellung oder einen Parameter im Code, um Namen und Beschreibung zu sehen.",
    aliases: (list: string) => `Auch genannt: ${list}`,
    reflectedPoly: (hex: string) => `Gespiegelte Form (der Wert in rechtsschiebenden Implementierungen): ${hex}`,
    shiftRight: "refin und refout sind beide true, daher lässt sich der CRC rechtsschiebend (ab dem LSB) berechnen",
    shiftLeft: "refin und refout sind beide false, daher lässt sich der CRC linksschiebend (ab dem MSB) berechnen",
    shiftMixed:
      "refin und refout unterscheiden sich, daher braucht sowohl die rechts- als auch die linksschiebende Implementierung irgendwo eine separate Bitumkehr",
  },
  params: {
    width: {
      title: "Breite",
      summary: "Die Anzahl der Bits des CRC. Sie entspricht der Anzahl der Register und dem Grad des Generatorpolynoms.",
      aliases: ["CRC-Länge", "Grad des Polynoms", "width"],
    },
    poly: {
      title: "Generatorpolynom",
      summary:
        "Die Koeffizienten von x^(width-1) bis x^0 ohne den höchsten Term x^width. Hier in normaler (nicht gespiegelter) Form geschrieben.",
      aliases: ["Polynom", "Normalform", "polynomial"],
    },
    init: {
      title: "Startwert",
      summary: "Der Wert, der vor dem ersten Eingabebit in das Register geladen wird.",
      aliases: ["Anfangswert", "initial value"],
    },
    refin: {
      title: "Eingabe spiegeln",
      summary:
        "Bei true wird jedes Eingabebyte ab dem LSB eingespeist. Das entspricht dem Umkehren der Bitreihenfolge im Byte und dem Einspeisen ab dem MSB.",
      aliases: ["gespiegelte Eingabe", "LSB zuerst (bei true)", "reflected input"],
    },
    refout: {
      title: "Ausgabe spiegeln",
      summary: "Bei true wird vor dem abschließenden XOR die Bitreihenfolge des ganzen Registers umgekehrt.",
      aliases: ["gespiegelte Ausgabe", "reflected output"],
    },
    xorout: {
      title: "Abschließender XOR-Wert",
      summary: "Der Wert, mit dem der CRC am Ende per XOR verknüpft wird. Bei 0 ändert sich nichts.",
      aliases: ["Ausgabe-XOR", "final XOR", "XorOut"],
    },
  },
  fields: {
    preset: {
      title: "Voreinstellung",
      summary:
        "Eine benannte CRC-Konfiguration. Die Auswahl setzt die 6 Parameter und die Eingabe 123456789, mit der der Prüfwert bestätigt wird.",
    },
    inputMode: {
      title: "Eingabeformat",
      summary:
        "Wie die Eingabe geschrieben wird: bits ist eine Folge aus 0 und 1, hex sind Bytes in Hexadezimal, text ist eine Zeichenkette als UTF-8-Bytes.",
    },
    input: {
      title: "Eingabe",
      summary:
        "Die Daten, deren CRC berechnet wird. Im Eingabeformat geschrieben; sie gehen Bit für Bit ab dem ersten Bit ins Register. Bei hex ist jede Zeile ein Rahmen, und der CRC-Bereich des gewählten Rahmens wird eingespeist.",
    },
    range: {
      title: "CRC-Bereich",
      summary:
        "Die Bytes, über die der CRC berechnet wird, als Bytenummer ab 0 am Anfang jedes Rahmens, beide Enden eingeschlossen. Ohne Ende reicht er bis zum Rahmenende (vor dem CRC-Feld, falls vorhanden). Auch durch Ziehen über die Bytes eines Rahmens wählbar.",
    },
    crcField: {
      title: "CRC in der Eingabe",
      summary:
        "Ankreuzen, wenn die Eingabe auch eine CRC enthält, wie ein empfangener Rahmen. Die Bytes direkt nach dem Bereich, width aufgerundet auf ganze Bytes, werden als CRC gelesen und mit der berechneten verglichen. BE beginnt mit dem höchsten, LE mit dem niedrigsten Byte.",
    },
  },
  names: {
    toc: "Inhalt",
    sections: {
      parts: "Aufbau eines Namens",
      families: "Familien mit gleichem poly",
      aliases: "Aliastabelle",
      paramMap: "Aliasse der Parameter",
      paramTable: "Tabelle der Parameternamen",
    },
    parts: {
      head: "zyklische Redundanzprüfung",
      width: "Breite",
      origin: "der Standard, das Produkt oder die Organisation, die ihn zuerst verwendet hat",
      note: "Die offiziellen Namen im reveng-Katalog haben diese Form; Breite und zweiter Teil zusammen bezeichnen eine Konfiguration.",
    },
    families: {
      note: "Auch bei gleicher Breite und gleichem poly ergibt ein anderes init, refin/refout oder xorout einen anderen CRC. Werte, die vom ersten Mitglied abweichen, sind hervorgehoben.",
      caption: (width: number, poly: string) => `Breite ${width}, poly ${poly}`,
      name: "Offizieller Name",
    },
    aliases: {
      ambiguous: "Namen, deren Bedeutung davon abhängt, wer sie verwendet",
      oneOf: (names: string) => `einer von ${names}`,
      alias: "Alias",
      name: "Offizieller Name",
    },
    paramMap: {
      note: "Fahre mit der Maus über einen Namen, um zu sehen, wo er wirkt und wie er noch heißt; wähle ihn, um zu seiner Zeile in der Tabelle unten zu springen.",
    },
    paramTable: { param: "Parameter", title: "Name", meaning: "Bedeutung", aliases: "Aliasse" },
  },
  narrow: {
    heading: "Eingrenzen",
    note: "Wähle einen Parameter, um nach seinen Werten zu verzweigen, und dann einen Zweig, um die Kandidaten zu verringern. Bleibt einer übrig, öffne ihn in der Visualisierung.",
    candidates: (n: number) => `${n} Kandidaten`,
    splitBy: "Verzweigen nach:",
    open: "In der Visualisierung öffnen",
    fixed: "Festgelegte Werte",
    none: "Noch keine",
    status: (n: number) => `Eingrenzen: ${n} Kandidaten`,
    shift: { right: "Rechtsschieben", left: "Linksschieben" },
  },
  generators: "Generatorpolynome",
  cyclic: {
    heading: "Warum „zyklische“ Redundanzprüfung?",
    wordRing: "Ring des Codeworts",
    wordNote:
      "Eine Nachricht gefolgt von ihrem CRC (ein Codewort), im Uhrzeigersinn angeordnet, x^0 oben. Einmal drehen heißt mit x multiplizieren. Das Drehen rechnet die Hardware (LFSR) der Visualisierung nicht, aber auch die gedrehte Folge lässt, durch das LFSR geschickt, alle Registerkästchen auf 0.",
    stateRing: "Ring der Zustände",
    stateNote:
      "Die Werte der Registerkästchen (ab r0) der Hardware (LFSR) der Visualisierung, wenn sie bei 0…01 beginnen und fortlaufend das Eingabebit 0 erhalten. Jeder Pfeil ist ein Takt, und der j-te Zustand ist x^j mod g(x).",
    seeWord: "Gedrehte Folge durch das LFSR der Visualisierung schicken",
    seeState: "Im LFSR der Visualisierung ansehen",
    forward: "Mit x multiplizieren (einmal drehen)",
    back: "Durch x teilen (einmal zurückdrehen)",
    rotated: (k: number) => `Drehungen k = ${k}`,
    word: "Gedrehte Bits",
    remainder: "Rest modulo g(x)",
    crcBit: "grüner Rand = als CRC angehängte Bits",
    explain: (n: number) =>
      `Die Länge des Rings und die Anzahl der Schritte, bis der Zustand zu x^0 zurückkehrt, sind beide n = ${n}. Da x^n mod g(x) gleich 1 ist, ändert sich der Rest nicht, wenn man beim herumlaufenden Bit x^n durch x^0 ersetzt. Ein gedrehtes Codewort bleibt also ein Codewort; Codes mit dieser Eigenschaft heißen zyklische Codes.`,
    shortened:
      "Echte CRCs werden meist auf Eingaben angewendet, die kürzer als n sind. Das ist ein verkürzter zyklischer Code: ein zyklischer Code, dessen führende Bits als 0 gelten.",
  },
  redundancy: {
    heading: "Warum „Redundanz“-Prüfung?",
    whatSection: "Was redundant ist",
    sent: "Gesendetes Codewort",
    message: (k: number) => `Nachricht ${k} Bits`,
    crc: (w: number) => `CRC ${w} Bits`,
    whatNote:
      "Die CRC-Bits werden aus der Nachricht berechnet und tragen keine neue Information. Erst diese zusätzlichen Bits erlauben dem Empfänger, die Daten durch Division durch g(x) zu prüfen.",
    spaceSection: "Codewörter sind nur ein Teil aller Bitfolgen",
    allWords: (n: number) => `${n}-Bit-Folgen`,
    codewords: "Durch g(x) teilbare Codewörter",
    ratio: "Anteil der Codewörter",
    spaceNote: (w: number) =>
      `Eine beschädigte Folge ist zufällig mit einer Wahrscheinlichkeit von etwa 1/2^${w} ein Codewort. Je größer width, desto seltener wird ein Fehler übersehen.`,
    gridLegend: "grün = Codewort, gelber Rand = empfangene Folge",
    stripTitle: (k: number, size: number) => `CRCs, die auf die empfangene Nachricht (${k} Bit) folgen könnten: ${size}`,
    stripLegend:
      "grün = der zur Nachricht passende CRC (nur er ergibt ein Codewort), gelber Rand = der empfangene CRC. Weichen sie ab, wird der Fehler erkannt",
    checkSection: "Beschädigen und prüfen",
    received: "Empfangene Folge (Bit auswählen, um es zu kippen)",
    error: "Fehler e (gesendet XOR empfangen)",
    burst: "Fehlerlänge",
    remainder: "Rest modulo g(x)",
    remainderNote: "Der Rest der empfangenen Folge ist gleich dem Rest von e modulo g(x).",
    verdict: {
      clean: "Kein Fehler",
      detected: "Fehler erkannt (Rest ist nicht 0)",
      missed: "Fehler übersehen (die beschädigte Folge ist ebenfalls ein Codewort, daher ist der Rest 0)",
    },
    reset: "Zurücksetzen",
    missedExample: "Übersehenes Beispiel",
    guarantee: (w: number) =>
      `Jeder 1-Bit-Fehler und jeder Fehler der Länge ${w} oder weniger wird erkannt. Übersehen wird ein Fehler nur, wenn e durch g(x) teilbar ist. Das übersehene Beispiel setzt e auf g(x) selbst, mit der Länge ${w + 1}.`,
  },
  currentSettings: {
    heading: "Aktuelle Einstellungen",
    openVisualizer: "Einstellungen auf der Visualisierungsseite ändern",
  },
  equivalence: {
    heading: "Äquivalenzen",
    note: "Wie die Parameter zusammenhängen. Die Beispiele werden mit den aktuellen Einstellungen und der aktuellen Eingabe berechnet (in der Seitenleiste unter „Aktuelle Einstellungen“).",
    sameSection: "Ersetzungen mit demselben CRC",
    left: "Ursprüngliche Einstellung",
    right: "Ersetzung",
    why: "Warum",
    example: "Beispiel mit den aktuellen Einstellungen",
    match: "gleich",
    prefix: "Präfix P",
    items: {
      refin: {
        title: "Gespiegelte Eingabe",
        left: "refin = true",
        right: "refin = false, wobei vorher die Bitreihenfolge jedes Eingabebytes umgedreht wird",
        why: "refin heißt, dass jedes Byte mit dem LSB zuerst eingeht. Dreht man zuerst die Reihenfolge innerhalb jedes Bytes um und gibt dann mit dem MSB zuerst ein, gelangen die Bits in derselben Reihenfolge ins Register.",
      },
      refout: {
        title: "Gespiegelte Ausgabe",
        left: "refout = true",
        right:
          "refout = false; danach den CRC erneut mit xorout verknüpfen, seine Bitreihenfolge umdrehen und noch einmal mit xorout verknüpfen",
        why: "refout spiegelt das Register vor dem abschließenden XOR. xorout entfernen, spiegeln und xorout wieder anwenden ergibt dasselbe.",
      },
      rightShift: {
        title: "Implementierung mit Rechtsschieben",
        left: "refin = refout = true",
        right:
          "Ohne Spiegelung; ein nach rechts schiebendes Register mit gespiegeltem poly und init, das jedes Byte mit dem LSB zuerst aufnimmt und nach dem niedrigsten Bit verzweigt",
        why: "Ein- und Ausgabe zu spiegeln ist dasselbe, wie mit dem ganzen Register gespiegelt zu rechnen. Ein gespiegeltes Register schiebt nach rechts, und sein poly ist ebenfalls gespiegelt.",
      },
      initPrefix: {
        title: "Startwert als Präfix",
        left: "init = I",
        right: "init = 0, mit einem width-Bit-Präfix P vor der Eingabe (P(x)·x^width ≡ I (mod g(x)))",
        why: "Gibt man P in ein Register mit Startwert 0 ein, bleibt der Wert I. Mit init = 0 ändern beliebig viele vorangestellte 0-Bits den CRC nicht; ein init ungleich 0 macht hinzugekommene oder verlorene führende Nullen erkennbar.",
      },
      affine: {
        title: "Was init und xorout beitragen",
        left: "init, xorout",
        right:
          "Der CRC mit init = xorout = 0, per XOR verknüpft mit dem CRC (ursprüngliche Einstellung) einer gleich langen Eingabe aus lauter Nullen",
        why: "Der CRC besteht nur aus XOR, daher gilt für gleich lange Eingaben a und b: crc(a ⊕ b) = crc(a) ⊕ crc(b) ⊕ crc(0…0). Die Wirkung von init und xorout ist eine Konstante, die nur von der Eingabelänge abhängt.",
      },
    },
    reasons: {
      notBytes: "Die Eingabe ist kein Vielfaches von 8 Bits und lässt sich nicht byteweise umdrehen",
      notReflected: "Gilt nicht, weil refin und refout nicht beide true sind",
      evenPoly: "Das niedrigste Bit von poly ist 0, daher lässt sich x nicht herausdividieren und es gibt kein Präfix",
    },
    inferSection: "Was aus dem Bekannten folgt",
    known: "Bekannt",
    follows: "Daraus folgt",
    rows: [
      {
        known: "refin = refout = true",
        follows:
          "Eine Implementierung mit Rechtsschieben berechnet ihn ohne Spiegelung von Ein- und Ausgabe. Ihr Code schreibt poly und init gespiegelt",
      },
      {
        known: "refin = refout = false",
        follows:
          "Eine Implementierung mit Linksschieben berechnet ihn ohne Spiegelung von Ein- und Ausgabe. Ihr Code schreibt poly und init unverändert",
      },
      { known: "refin ≠ refout", follows: "Ob nach rechts oder links geschoben wird, irgendwo ist eine eigene Bitumkehr nötig" },
      {
        known: "Der Code schiebt nach rechts (1 Bit, Verzweigung nach dem niedrigsten Bit)",
        follows:
          "Spiegelt er Ein- und Ausgabe nicht gesondert, ist refin = refout = true. Die Bitumkehr der poly-Konstante ergibt das normale poly",
      },
      {
        known: "Der Code schiebt nach links (1 Bit, Verzweigung nach dem höchsten Bit)",
        follows:
          "Spiegelt er Ein- und Ausgabe nicht gesondert, ist refin = refout = false. Die poly-Konstante ist das normale poly",
      },
      {
        known: "Das niedrigste Bit der poly-Konstante im Code ist 0",
        follows:
          "Ein normales poly hat immer das niedrigste Bit 1 (das konstante Glied des Generators), also ist diese Konstante gespiegelt und der Code schiebt nach rechts",
      },
    ],
    current: "Mit den aktuellen Einstellungen",
    direction: {
      right: "Eine Implementierung mit Rechtsschieben berechnet ihn ohne Spiegelung von Ein- und Ausgabe",
      left: "Eine Implementierung mit Linksschieben berechnet ihn ohne Spiegelung von Ein- und Ausgabe",
      mixed: "Ob nach rechts oder links geschoben wird, eine eigene Bitumkehr ist nötig",
    },
    codeConstants: (poly: string, init: string) => `Der Code der Implementierung schreibt poly = ${poly} und init = ${init}`,
    ambiguous:
      "Auch die gespiegelte Form dieses poly hat das niedrigste Bit 1, daher verrät die Konstante allein nicht, ob sie normal oder gespiegelt ist",
  },
  check: {
    heading: "Warum „Prüfung“?",
    note: "Wie der Empfänger die Daten tatsächlich prüft. Die Werte werden mit den aktuellen Einstellungen und der aktuellen Eingabe berechnet (in der Seitenleiste unter „Aktuelle Einstellungen“).",
    frameSection: "Gesendete Bitfolge",
    frameNote:
      "Die Nachricht wird gefolgt von ihrem CRC gesendet. CRCs mit refin und refout true werden mit dem niedrigsten Byte zuerst angehängt. Ein Bit auswählen, um es zu kippen (als wäre es unterwegs beschädigt worden).",
    message: (n: number) => `Nachricht (${n} Bits)`,
    crc: (n: number) => `CRC (${n} Bits, grüner Rand)`,
    values: "rot = 1, weiß = 0",
    flipped: "gelber Rand = gekipptes Bit",
    reset: "Zurücksetzen",
    methodsSection: "Arten der Prüfung",
    recheck: {
      title: "1. Neu berechnen und vergleichen",
      note: "Den CRC der empfangenen Nachricht berechnen und mit dem empfangenen CRC vergleichen.",
      computed: "CRC der Nachricht",
      received: "Empfangener CRC",
    },
    whole: {
      title: "2. Das ganze Codewort durchrechnen",
      note: "Den CRC der ganzen empfangenen Folge mit denselben Einstellungen berechnen. Ohne Fehler ergibt sich eine Konstante, die nur von den Einstellungen abhängt, nicht von der Nachricht (der Rest). Mit xorout 0 und ohne Spiegelung ist der Rest 0. Da mit einer Konstanten verglichen wird, kann Hardware prüfen, ohne Nachricht und CRC zu unterscheiden.",
      value: "CRC der ganzen Folge",
      residue: "Rest",
      notApplicable:
        "refin und refout unterscheiden sich, daher passt der angehängte CRC nicht zum Register und das Ergebnis ist nicht konstant",
    },
    ok: "Kein Fehler",
    ng: "Fehler",
    sameVerdict: "Wo beide gelten, stimmen die beiden Ergebnisse immer überein.",
    checkSection: "Prüfwert",
    catalogue: "Prüfwert aus dem Katalog (check)",
    computedCheck: "Aus 123456789 berechneter CRC",
    checkNote:
      "Der Prüfwert dient nicht dazu, Fehler zu finden, sondern eine Implementierung zu überprüfen. Liefert die eigene Implementierung diesen Wert für die Eingabe 123456789, stimmen die Einstellungen.",
    custom: "Keine Voreinstellung, daher gibt es keinen Prüfwert aus dem Katalog.",
    limitsSection: "Was ein CRC nicht prüfen kann",
    limits: [
      "Ein CRC meldet nur, dass ein Fehler vorliegt; er behebt ihn nicht. Dafür braucht es einen anderen Mechanismus, etwa eine erneute Übertragung.",
      "Wer die Nachricht ändert und den CRC neu berechnet, bleibt unbemerkt. Gegen absichtliche Manipulation verwendet man einen Hash oder MAC.",
    ],
  },
  table: {
    heading: "Tabellenverfahren (byteweise)",
    note: "Viele Bibliotheken bauen zuerst eine Tabelle T mit 256 Werten und rechnen dann byteweise. Die Werte werden mit den aktuellen Einstellungen und der aktuellen Eingabe berechnet (in der Seitenleiste unter „Aktuelle Einstellungen“).",
    direction: { left: "Tabelle mit Linksschieben", right: "Tabelle mit Rechtsschieben (refin und refout sind true)" },
    reflectNote:
      "Ist refin true, wird die Bitreihenfolge jedes Eingabebytes vorher umgedreht; ist refout true, wird das Ergebnis am Ende umgedreht.",
    tableTitle: "Tabelle T (256 Werte)",
    tableNote:
      "Zeilen sind die oberen 4 Bits des Index, Spalten die unteren 4 Bits. Einen Wert auswählen, um zu sehen, wie er entsteht.",
    entryTitle: (i: string, value: string) => `Wie T[${i}] = ${value} entsteht`,
    entryNote: {
      left: "Die 8 Bits des Index werden, MSB zuerst, 8 Takte lang in ein Register mit 0 eingespeist. Das sind 8 Takte der bitweisen Berechnung.",
      right:
        "Die 8 Bits des Index werden, LSB zuerst, 8 Takte lang in ein nach rechts schiebendes Register mit 0 eingespeist. Das sind 8 Takte der bitweisen Berechnung.",
    },
    clock: "Takt",
    bit: "Eingabebit",
    feedback: "Rückkopplung",
    shifted: "Geschoben",
    xor: "XOR mit",
    noXor: "keins",
    reg: "Register",
    modes: { value: "Wert bilden", table: "Tabelle bilden", use: "Tabelle nutzen" },
    modesLabel: "Was abgespielt wird",
    stepsTitle: "Byteweise Berechnung",
    formula: "Aktualisierung",
    start: "Startwert",
    byte: "Byte",
    before: "crc vorher",
    index: "Index",
    entry: "T[Index]",
    after: "crc nachher",
    result: "Ergebnis mit Tabelle",
    bitwise: "Bitweise berechneter CRC",
    match: "gleich",
    notBytes: "Die Eingabe ist kein Vielfaches von 8 Bits und lässt sich nicht byteweise berechnen.",
  },
  estimate: {
    heading: "Schätzung (Parameter aus Paaren von Daten und CRC finden)",
    note: "Mehrere Paare aus Daten und ihrem CRC eingeben und Suchen wählen, um passende Parameter im Katalog und per Brute Force zu finden.",
    format: "Datenformat",
    data: "Daten",
    crc: "CRC (hex)",
    width: "width",
    widthAuto: (n: number) => `Leer: aus den Stellen des CRC (jetzt ${n})`,
    addRow: "Paar hinzufügen",
    removeRow: "Dieses Paar entfernen",
    search: "Suchen",
    catalogueTitle: "Aus dem Katalog",
    catalogueTable: (w: number) => `Katalog (width ${w} zuerst)`,
    noCatalogue: "Keine Voreinstellung passt.",
    bruteTitle: "Brute Force",
    tooWide: (max: number) => `Brute Force läuft nur, wenn width höchstens ${max} ist.`,
    needPair: "Brute Force braucht mindestens zwei gleich lange Paare.",
    none: "Keine passenden Parameter gefunden.",
    initUnknown: "Ohne Paare unterschiedlicher Länge sind init und xorout nicht eindeutig (Werte für init = 0).",
    more: (n: number) => `${n} weitere`,
    open: "In der Visualisierung öffnen",
    hintsTitle: "Paare sammeln",
    hints: [
      "Zwei oder mehr gleich lange Paare grenzen poly und Spiegelung unabhängig von init und xorout ein.",
      "Mindestens ein Paar anderer Länge bestimmt zusätzlich init und xorout.",
      "Brute Force ist auf width 16 oder weniger beschränkt. Breitere CRCs werden im Katalog gesucht.",
    ],
    status: (n: number) => `Schätzung: ${n} Kandidaten`,
    errors: { notHex: "Nicht als hexadezimale Bytes lesbar", crc: "Einen Hexwert eingeben, der in width Bits passt" },
  },
  listSeparator: ", ",
  /** Heading of the official name of a preset in tables. */
  presetName: "Offizieller Name",
  /** Note under a preset table on its check column. */
  presetCheckNote: "check ist die CRC der Eingabe 123456789.",
};
