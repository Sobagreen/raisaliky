/**
 * 33 authored classic compositions in seven categories.
 * Every line is replayed through the production engine by tests/khet-puzzles.test.js.
 * No class abilities, temporary pieces, piercing shots or mixed-owner swaps are allowed.
 */
export const PUZZLE_CATEGORIES = [
  {
    "id": "mate",
    "label": "Мат в 3 хода",
    "short": "Мат в 3",
    "description": "Форсированный мат ровно за три действия серебра; проверяются все защиты."
  },
  {
    "id": "sacrifice",
    "label": "Жертва и форсированный мат",
    "short": "Жертва",
    "description": "Сначала отдайте свою фигуру обязательным лазером, затем доведите мат до конца."
  },
  {
    "id": "reflection",
    "label": "Длинные отражения",
    "short": "Отражения",
    "description": "Один точный ход и длинная лазерная трасса; это не обозначение форсированного мата."
  },
  {
    "id": "defense",
    "label": "Единственная защита",
    "short": "Защита",
    "description": "Найдите единственный ход, после которого у красных не останется мата в один ход."
  },
  {
    "id": "double",
    "label": "Двойная угроза · мат в 2",
    "short": "Двойная угроза",
    "description": "Создайте две немедленные угрозы и форсированный мат за два действия серебра."
  },
  {
    "id": "mechanism",
    "label": "Механика классики",
    "short": "Механика",
    "description": "Отдельные этюды на дружественный обмен, фронт Анубиса, сфинкса и запретные зоны."
  },
  {
    "id": "master",
    "label": "Мастер · мат в 4",
    "short": "Мат в 4",
    "description": "Форсированный мат ровно за четыре действия серебра; проверяются все легальные защиты."
  }
];

export const PUZZLES = [
  {
    "id": "mate-01-стеклянный-коридор",
    "title": "Стеклянный коридор",
    "category": "mate",
    "categoryLabel": "Мат в 3 хода",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 1,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 3 действия серебра. После каждого хода лазер обязателен; решатель рассматривает все легальные ответы красных, а не только главный вариант.",
    "shortGoal": "Мат в 3 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "C5",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "H6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "C6",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "D8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "I2",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "B7",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "D1",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "H6",
        "to": "I6"
      },
      {
        "kind": "move",
        "from": "I7",
        "to": "I8"
      },
      {
        "kind": "move",
        "from": "I6",
        "to": "I7"
      },
      {
        "kind": "move",
        "from": "D1",
        "to": "D2"
      },
      {
        "kind": "move",
        "from": "I7",
        "to": "J8"
      }
    ],
    "notation": [
      "H6 → I6",
      "I7 → I8",
      "I6 → I7",
      "D1 → D2",
      "I7 → J8"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Ищите не просто выигрышный ход, а линию, которая остаётся выигрышной после любого легального ответа красных.",
      "Главный вариант: H6 → I6 · I7 → I8 · I6 → I7 · D1 → D2 · I7 → J8."
    ],
    "steps": [
      "Серебро: H6 → I6. Луч ушёл за пределы поля",
      "Красные: I7 → I8. Луч ушёл за пределы поля",
      "Серебро: I6 → I7. Луч ушёл за пределы поля",
      "Красные: D1 → D2. Луч ушёл за пределы поля",
      "Серебро: I7 → J8. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Здесь важна не одна красивая линия, а сеть угроз: каждое действие серебра меняет обязательную трассу, а у красных есть несколько способов попытаться её разорвать."
  },
  {
    "id": "mate-02-два-шага-к-краю",
    "title": "Два шага к краю",
    "category": "mate",
    "categoryLabel": "Мат в 3 хода",
    "goalType": "forced",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 2,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 3 действия серебра. После каждого хода лазер обязателен; решатель рассматривает все легальные ответы красных, а не только главный вариант.",
    "shortGoal": "Мат в 3 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "I5",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "G7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "B7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "C7",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "C8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "G8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "D1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "B6",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "A6",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "C7",
        "side": -1
      },
      {
        "kind": "move",
        "from": "G7",
        "to": "H8"
      },
      {
        "kind": "move",
        "from": "C7",
        "to": "D8"
      },
      {
        "kind": "move",
        "from": "A6",
        "to": "B5"
      },
      {
        "kind": "move",
        "from": "G8",
        "to": "H7"
      }
    ],
    "notation": [
      "C7 ↺",
      "G7 → H8",
      "C7 → D8",
      "A6 → B5",
      "G8 → H7"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Ищите не просто выигрышный ход, а линию, которая остаётся выигрышной после любого легального ответа красных.",
      "Главный вариант: C7 ↺ · G7 → H8 · C7 → D8 · A6 → B5 · G8 → H7."
    ],
    "steps": [
      "Серебро: C7 ↺. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: G7 → H8. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: C7 → D8. Луч ушёл за пределы поля Отражений: 3.",
      "Красные: A6 → B5. Луч ушёл за пределы поля",
      "Серебро: G8 → H7. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Здесь важна не одна красивая линия, а сеть угроз: каждое действие серебра меняет обязательную трассу, а у красных есть несколько способов попытаться её разорвать."
  },
  {
    "id": "mate-03-ловушка-на-пересечении",
    "title": "Ловушка на пересечении",
    "category": "mate",
    "categoryLabel": "Мат в 3 хода",
    "goalType": "forced",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 1,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 3 действия серебра. После каждого хода лазер обязателен; решатель рассматривает все легальные ответы красных, а не только главный вариант.",
    "shortGoal": "Мат в 3 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "D3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "F4",
        "owner": "red",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "B7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "I2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "E5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "J7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "F8",
        "owner": "red",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "E2",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "F5",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F2",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "I2",
        "to": "I3"
      },
      {
        "kind": "move",
        "from": "F4",
        "to": "G5"
      },
      {
        "kind": "move",
        "from": "I3",
        "to": "I4"
      },
      {
        "kind": "move",
        "from": "E2",
        "to": "E3"
      },
      {
        "kind": "move",
        "from": "I4",
        "to": "J5"
      }
    ],
    "notation": [
      "I2 → I3",
      "F4 → G5",
      "I3 → I4",
      "E2 → E3",
      "I4 → J5"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Ищите не просто выигрышный ход, а линию, которая остаётся выигрышной после любого легального ответа красных.",
      "Главный вариант: I2 → I3 · F4 → G5 · I3 → I4 · E2 → E3 · I4 → J5."
    ],
    "steps": [
      "Серебро: I2 → I3. Уничтожено: 1 · B7 Отражений: 1.",
      "Красные: F4 → G5. Луч ушёл за пределы поля",
      "Серебро: I3 → I4. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: E2 → E3. Луч ушёл за пределы поля",
      "Серебро: I4 → J5. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Здесь важна не одна красивая линия, а сеть угроз: каждое действие серебра меняет обязательную трассу, а у красных есть несколько способов попытаться её разорвать."
  },
  {
    "id": "mate-04-тихий-разворот",
    "title": "Тихий разворот",
    "category": "mate",
    "categoryLabel": "Мат в 3 хода",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 1,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 3 действия серебра. После каждого хода лазер обязателен; решатель рассматривает все легальные ответы красных, а не только главный вариант.",
    "shortGoal": "Мат в 3 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "I6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "F2",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "E7",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "J4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "J5",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "F1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "G5",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "A6",
        "owner": "red",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "A4",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "F1",
        "to": "E2"
      },
      {
        "kind": "move",
        "from": "F2",
        "to": "G2"
      },
      {
        "kind": "move",
        "from": "J4",
        "to": "J3"
      },
      {
        "kind": "move",
        "from": "G2",
        "to": "G3"
      },
      {
        "kind": "rotate",
        "at": "E2",
        "side": -1
      }
    ],
    "notation": [
      "F1 → E2",
      "F2 → G2",
      "J4 → J3",
      "G2 → G3",
      "E2 ↺"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Ищите не просто выигрышный ход, а линию, которая остаётся выигрышной после любого легального ответа красных.",
      "Главный вариант: F1 → E2 · F2 → G2 · J4 → J3 · G2 → G3 · E2 ↺."
    ],
    "steps": [
      "Серебро: F1 → E2. Уничтожено: 1 · A4 Отражений: 1.",
      "Красные: F2 → G2. Уничтожено: 1 · A6",
      "Серебро: J4 → J3. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: G2 → G3. Луч ушёл за пределы поля",
      "Серебро: E2 ↺. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Здесь важна не одна красивая линия, а сеть угроз: каждое действие серебра меняет обязательную трассу, а у красных есть несколько способов попытаться её разорвать."
  },
  {
    "id": "mate-05-финальная-диагональ",
    "title": "Финальная диагональ",
    "category": "mate",
    "categoryLabel": "Мат в 3 хода",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 1,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 3 действия серебра. После каждого хода лазер обязателен; решатель рассматривает все легальные ответы красных, а не только главный вариант.",
    "shortGoal": "Мат в 3 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "B4",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "J5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "I6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "B8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "E8",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "F8",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "F4",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "I6",
        "side": -1
      },
      {
        "kind": "move",
        "from": "I7",
        "to": "I8"
      },
      {
        "kind": "move",
        "from": "I6",
        "to": "J7"
      },
      {
        "kind": "move",
        "from": "F4",
        "to": "F5"
      },
      {
        "kind": "move",
        "from": "J7",
        "to": "J8"
      }
    ],
    "notation": [
      "I6 ↺",
      "I7 → I8",
      "I6 → J7",
      "F4 → F5",
      "J7 → J8"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Ищите не просто выигрышный ход, а линию, которая остаётся выигрышной после любого легального ответа красных.",
      "Главный вариант: I6 ↺ · I7 → I8 · I6 → J7 · F4 → F5 · J7 → J8."
    ],
    "steps": [
      "Серебро: I6 ↺. Уничтожено: 1 · J5",
      "Красные: I7 → I8. Уничтожено: 1 · B8",
      "Серебро: I6 → J7. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: F4 → F5. Уничтожено: 1 · E8",
      "Серебро: J7 → J8. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Здесь важна не одна красивая линия, а сеть угроз: каждое действие серебра меняет обязательную трассу, а у красных есть несколько способов попытаться её разорвать."
  },
  {
    "id": "sacrifice-01-ценой-анубиса",
    "title": "Ценой Анубиса",
    "category": "sacrifice",
    "categoryLabel": "Жертва и форсированный мат",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": {
      "square": "J3",
      "type": "anubis"
    },
    "goal": "Форсированный мат в 3 действия с настоящей жертвой: первым ходом серебро теряет свою фигуру Анубиса на J3, но сохраняет выигрыш против всех защит.",
    "shortGoal": "Жертва на J3 · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "F1",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "H8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "I3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "G4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "D5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "F3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "E4",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B6",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "A5",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "I3",
        "to": "J4"
      },
      {
        "kind": "move",
        "from": "H8",
        "to": "I8"
      },
      {
        "kind": "move",
        "from": "G4",
        "to": "H4"
      },
      {
        "kind": "move",
        "from": "A5",
        "to": "B5"
      },
      {
        "kind": "move",
        "from": "H4",
        "to": "I4"
      }
    ],
    "notation": [
      "I3 → J4",
      "H8 → I8",
      "G4 → H4",
      "A5 → B5",
      "H4 → I4"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Первым ходом придётся пожертвовать фигурой на J3; дальше оставшиеся два хода должны закрыть все защиты.",
      "Главный вариант: I3 → J4 · H8 → I8 · G4 → H4 · A5 → B5 · H4 → I4."
    ],
    "steps": [
      "Серебро: I3 → J4. Уничтожено: 1 · J3",
      "Красные: H8 → I8. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: G4 → H4. Луч ушёл за пределы поля Отражений: 2.",
      "Красные: A5 → B5. Луч ушёл за пределы поля",
      "Серебро: H4 → I4. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Жертва на J3 не является случайной потерей: она меняет линию огня и освобождает решающий маршрут. Проверьте, что после потери мат всё ещё форсирован."
  },
  {
    "id": "sacrifice-02-жертва-на-g1",
    "title": "Жертва на G1",
    "category": "sacrifice",
    "categoryLabel": "Жертва и форсированный мат",
    "goalType": "forced",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": {
      "square": "G1",
      "type": "anubis"
    },
    "goal": "Форсированный мат в 3 действия с настоящей жертвой: первым ходом серебро теряет свою фигуру Анубиса на G1, но сохраняет выигрыш против всех защит.",
    "shortGoal": "Жертва на G1 · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "F6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "D7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "J4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "G1",
        "owner": "silver",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "G2",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "A3",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "G1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "G2",
        "to": "H1"
      },
      {
        "kind": "rotate",
        "at": "F2",
        "side": -1
      },
      {
        "kind": "move",
        "from": "A3",
        "to": "A4"
      },
      {
        "kind": "move",
        "from": "D2",
        "to": "D1"
      }
    ],
    "notation": [
      "G1 ↻",
      "G2 → H1",
      "F2 ↺",
      "A3 → A4",
      "D2 → D1"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Первым ходом придётся пожертвовать фигурой на G1; дальше оставшиеся два хода должны закрыть все защиты.",
      "Главный вариант: G1 ↻ · G2 → H1 · F2 ↺ · A3 → A4 · D2 → D1."
    ],
    "steps": [
      "Серебро: G1 ↻. Уничтожено: 1 · G1",
      "Красные: G2 → H1. Луч ушёл за пределы поля",
      "Серебро: F2 ↺. Уничтожено: 1 · H1",
      "Красные: A3 → A4. Луч ушёл за пределы поля",
      "Серебро: D2 → D1. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Жертва на G1 не является случайной потерей: она меняет линию огня и освобождает решающий маршрут. Проверьте, что после потери мат всё ещё форсирован."
  },
  {
    "id": "sacrifice-03-две-потери-один-мат",
    "title": "Две потери, один мат",
    "category": "sacrifice",
    "categoryLabel": "Жертва и форсированный мат",
    "goalType": "forced",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": {
      "square": "C1",
      "type": "pyramid"
    },
    "goal": "Форсированный мат в 3 действия с настоящей жертвой: первым ходом серебро теряет свою пирамиду на C1, но сохраняет выигрыш против всех защит.",
    "shortGoal": "Жертва на C1 · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "B7",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "I8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "C1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "C8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "B6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "I3",
        "owner": "silver",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "H7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B4",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "E8",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "H7",
        "to": "I7"
      },
      {
        "kind": "move",
        "from": "B4",
        "to": "B5"
      },
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "B5",
        "to": "C6"
      },
      {
        "kind": "move",
        "from": "I7",
        "to": "J8"
      }
    ],
    "notation": [
      "H7 → I7",
      "B4 → B5",
      "J1 ↻",
      "B5 → C6",
      "I7 → J8"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Первым ходом придётся пожертвовать фигурой на C1; дальше оставшиеся два хода должны закрыть все защиты.",
      "Главный вариант: H7 → I7 · B4 → B5 · J1 ↻ · B5 → C6 · I7 → J8."
    ],
    "steps": [
      "Серебро: H7 → I7. Уничтожено: 1 · C1",
      "Красные: B4 → B5. Уничтожено: 1 · C8",
      "Серебро: J1 ↻. Луч ушёл за пределы поля",
      "Красные: B5 → C6. Уничтожено: 1 · E8",
      "Серебро: I7 → J8. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Жертва на C1 не является случайной потерей: она меняет линию огня и освобождает решающий маршрут. Проверьте, что после потери мат всё ещё форсирован."
  },
  {
    "id": "sacrifice-04-разворот-с-жертвой",
    "title": "Разворот с жертвой",
    "category": "sacrifice",
    "categoryLabel": "Жертва и форсированный мат",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": {
      "square": "I4",
      "type": "anubis"
    },
    "goal": "Форсированный мат в 3 действия с настоящей жертвой: первым ходом серебро теряет свою фигуру Анубиса на I4, но сохраняет выигрыш против всех защит.",
    "shortGoal": "Жертва на I4 · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "D3",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "J4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B3",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "F5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "D8",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "I4",
        "owner": "silver",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "H6",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "A3",
        "owner": "red",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "F7",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "D3",
        "to": "D2"
      },
      {
        "kind": "move",
        "from": "F5",
        "to": "E4"
      },
      {
        "kind": "move",
        "from": "D2",
        "to": "D3"
      },
      {
        "kind": "move",
        "from": "E4",
        "to": "D4"
      }
    ],
    "notation": [
      "J1 ↻",
      "D3 → D2",
      "F5 → E4",
      "D2 → D3",
      "E4 → D4"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Первым ходом придётся пожертвовать фигурой на I4; дальше оставшиеся два хода должны закрыть все защиты.",
      "Главный вариант: J1 ↻ · D3 → D2 · F5 → E4 · D2 → D3 · E4 → D4."
    ],
    "steps": [
      "Серебро: J1 ↻. Уничтожено: 1 · I4 Отражений: 1.",
      "Красные: D3 → D2. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: F5 → E4. Луч ушёл за пределы поля Отражений: 2.",
      "Красные: D2 → D3. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: E4 → D4. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Жертва на I4 не является случайной потерей: она меняет линию огня и освобождает решающий маршрут. Проверьте, что после потери мат всё ещё форсирован."
  },
  {
    "id": "sacrifice-05-последняя-пирамида",
    "title": "Последняя пирамида",
    "category": "sacrifice",
    "categoryLabel": "Жертва и форсированный мат",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": {
      "square": "C3",
      "type": "pyramid"
    },
    "goal": "Форсированный мат в 3 действия с настоящей жертвой: первым ходом серебро теряет свою пирамиду на C3, но сохраняет выигрыш против всех защит.",
    "shortGoal": "Жертва на C3 · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "H7",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "C8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "H6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "C1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "B3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "F6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "G7",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "A3",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "C1",
        "side": -1
      },
      {
        "kind": "move",
        "from": "D8",
        "to": "C7"
      },
      {
        "kind": "rotate",
        "at": "F6",
        "side": -1
      },
      {
        "kind": "move",
        "from": "A3",
        "to": "B4"
      },
      {
        "kind": "rotate",
        "at": "F6",
        "side": -1
      }
    ],
    "notation": [
      "C1 ↺",
      "D8 → C7",
      "F6 ↺",
      "A3 → B4",
      "F6 ↺"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Первым ходом придётся пожертвовать фигурой на C3; дальше оставшиеся два хода должны закрыть все защиты.",
      "Главный вариант: C1 ↺ · D8 → C7 · F6 ↺ · A3 → B4 · F6 ↺."
    ],
    "steps": [
      "Серебро: C1 ↺. Уничтожено: 1 · C3 Отражений: 1.",
      "Красные: D8 → C7. Уничтожено: 1 · B3 Отражений: 1.",
      "Серебро: F6 ↺. Уничтожено: 1 · C7 Отражений: 1.",
      "Красные: A3 → B4. Луч ушёл за пределы поля",
      "Серебро: F6 ↺. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Жертва на C3 не является случайной потерей: она меняет линию огня и освобождает решающий маршрут. Проверьте, что после потери мат всё ещё форсирован."
  },
  {
    "id": "reflection-01-пять-граней",
    "title": "Пять граней",
    "category": "reflection",
    "categoryLabel": "Длинные отражения",
    "goalType": "reflection",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": 1,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": 5,
    "reflectionPath": "J1 → J4 → B4 → B6 → E6 → E5 → D5",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "За один обычный ход поразите красного фараона лучом ровно с 5 отражениями. Выигрышное действие единственное; это этюд на трассу, а не форсированный мат в несколько ходов.",
    "shortGoal": "1 ход · 5 отражений",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "D7",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "D5",
        "owner": "red",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "E3",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "E6",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "B4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "H6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "J4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B6",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "G8",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "D1",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "E5",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "G2",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "H7",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      }
    ],
    "notation": [
      "J1 ↻"
    ],
    "hints": [
      "Не ищите короткий путь: следите за сторонами зеркал и считаете отражения до попадания в фараона.",
      "Нужен маршрут ровно с 5 отражениями. Подсказка: единственный выигрышный ход меняет направление фигуры.",
      "Главный вариант: J1 ↻. Трасса: J1 → J4 → B4 → B6 → E6 → E5 → D5."
    ],
    "steps": [
      "Серебро: J1 ↻. Фараон красных поражён Отражений: 5."
    ],
    "idea": "Маршрут луча: J1 → J4 → B4 → B6 → E6 → E5 → D5. Считайте каждое отражение и сторону фигуры: один лишний или недостающий поворот меняет весь путь."
  },
  {
    "id": "reflection-02-петля-через-c2",
    "title": "Петля через C2",
    "category": "reflection",
    "categoryLabel": "Длинные отражения",
    "goalType": "reflection",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": 1,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": 5,
    "reflectionPath": "J1 → C1 → C2 → B2 → B7 → F7 → F3",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "За один обычный ход поразите красного фараона лучом ровно с 5 отражениями. Выигрышное действие единственное; это этюд на трассу, а не форсированный мат в несколько ходов.",
    "shortGoal": "1 ход · 5 отражений",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "F3",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "B2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "H8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "I6",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "D5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "C1",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "E3",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "B7",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "F7",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "E6",
        "owner": "red",
        "type": "anubis",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "C2",
        "side": -1
      }
    ],
    "notation": [
      "C2 ↺"
    ],
    "hints": [
      "Не ищите короткий путь: следите за сторонами зеркал и считаете отражения до попадания в фараона.",
      "Нужен маршрут ровно с 5 отражениями. Подсказка: единственный выигрышный ход меняет направление фигуры.",
      "Главный вариант: C2 ↺. Трасса: J1 → C1 → C2 → B2 → B7 → F7 → F3."
    ],
    "steps": [
      "Серебро: C2 ↺. Фараон красных поражён Отражений: 5."
    ],
    "idea": "Маршрут луча: J1 → C1 → C2 → B2 → B7 → F7 → F3. Считайте каждое отражение и сторону фигуры: один лишний или недостающий поворот меняет весь путь."
  },
  {
    "id": "reflection-03-маршрут-через-d5",
    "title": "Маршрут через D5",
    "category": "reflection",
    "categoryLabel": "Длинные отражения",
    "goalType": "reflection",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": 1,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": 5,
    "reflectionPath": "J1 → G1 → G3 → I3 → I5 → D5 → D8",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "За один обычный ход поразите красного фараона лучом ровно с 5 отражениями. Выигрышное действие единственное; это этюд на трассу, а не форсированный мат в несколько ходов.",
    "shortGoal": "1 ход · 5 отражений",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "G3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "G1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F8",
        "owner": "silver",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "D3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C1",
        "owner": "silver",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "C6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "I5",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "E2",
        "owner": "red",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "I3",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "C6",
        "to": "D5"
      }
    ],
    "notation": [
      "C6 → D5"
    ],
    "hints": [
      "Не ищите короткий путь: следите за сторонами зеркал и считаете отражения до попадания в фараона.",
      "Нужен маршрут ровно с 5 отражениями. Подсказка: единственный выигрышный ход меняет позицию фигуры.",
      "Главный вариант: C6 → D5. Трасса: J1 → G1 → G3 → I3 → I5 → D5 → D8."
    ],
    "steps": [
      "Серебро: C6 → D5. Фараон красных поражён Отражений: 5."
    ],
    "idea": "Маршрут луча: J1 → G1 → G3 → I3 → I5 → D5 → D8. Считайте каждое отражение и сторону фигуры: один лишний или недостающий поворот меняет весь путь."
  },
  {
    "id": "reflection-04-шесть-отражений",
    "title": "Шесть отражений",
    "category": "reflection",
    "categoryLabel": "Длинные отражения",
    "goalType": "reflection",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": 1,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": 6,
    "reflectionPath": "J1 → G1 → G4 → I4 → I8 → J8 → J5 → B5",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "За один обычный ход поразите красного фараона лучом ровно с 6 отражениями. Выигрышное действие единственное; это этюд на трассу, а не форсированный мат в несколько ходов.",
    "shortGoal": "1 ход · 6 отражений",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "E6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "B5",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "D3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "G4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "J8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "H4",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "J5",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "G1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F7",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "H3",
        "owner": "red",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "A5",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "C3",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "E4",
        "owner": "red",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "I8",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "H4",
        "to": "I4"
      }
    ],
    "notation": [
      "H4 → I4"
    ],
    "hints": [
      "Не ищите короткий путь: следите за сторонами зеркал и считаете отражения до попадания в фараона.",
      "Нужен маршрут ровно с 6 отражениями. Подсказка: единственный выигрышный ход меняет позицию фигуры.",
      "Главный вариант: H4 → I4. Трасса: J1 → G1 → G4 → I4 → I8 → J8 → J5 → B5."
    ],
    "steps": [
      "Серебро: H4 → I4. Фараон красных поражён Отражений: 6."
    ],
    "idea": "Маршрут луча: J1 → G1 → G4 → I4 → I8 → J8 → J5 → B5. Считайте каждое отражение и сторону фигуры: один лишний или недостающий поворот меняет весь путь."
  },
  {
    "id": "reflection-05-дальний-обратный-луч",
    "title": "Дальний обратный луч",
    "category": "reflection",
    "categoryLabel": "Длинные отражения",
    "goalType": "reflection",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": 1,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": 5,
    "reflectionPath": "J1 → B1 → B7 → H7 → H4 → E4 → E3",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "За один обычный ход поразите красного фараона лучом ровно с 5 отражениями. Выигрышное действие единственное; это этюд на трассу, а не форсированный мат в несколько ходов.",
    "shortGoal": "1 ход · 5 отражений",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "I7",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "E3",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "H7",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "B1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "I3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "D5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "E6",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "C5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "A4",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "B7",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C2",
        "owner": "red",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "H4",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "D5",
        "to": "E4"
      }
    ],
    "notation": [
      "D5 → E4"
    ],
    "hints": [
      "Не ищите короткий путь: следите за сторонами зеркал и считаете отражения до попадания в фараона.",
      "Нужен маршрут ровно с 5 отражениями. Подсказка: единственный выигрышный ход меняет позицию фигуры.",
      "Главный вариант: D5 → E4. Трасса: J1 → B1 → B7 → H7 → H4 → E4 → E3."
    ],
    "steps": [
      "Серебро: D5 → E4. Фараон красных поражён Отражений: 5."
    ],
    "idea": "Маршрут луча: J1 → B1 → B7 → H7 → H4 → E4 → E3. Считайте каждое отражение и сторону фигуры: один лишний или недостающий поворот меняет весь путь."
  },
  {
    "id": "defense-01-единственный-шаг-e8",
    "title": "Единственный шаг E8",
    "category": "defense",
    "categoryLabel": "Единственная защита",
    "goalType": "defense",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": null,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": 3,
    "expectedSafeActions": 1,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Найдите единственную защиту от мата в 1. В исходной позиции у красных есть 3 немедленных выигрышных действия; после вашего хода их не должно остаться. Сам мат здесь не является целью.",
    "shortGoal": "1 ход · единственная защита",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "E8",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "B2",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "H2",
        "owner": "silver",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "D4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "I5",
        "owner": "red",
        "type": "anubis",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "E8",
        "to": "F7"
      }
    ],
    "notation": [
      "E8 → F7"
    ],
    "hints": [
      "Представьте, что сейчас ходят красные. Сначала найдите их немедленный мат, затем ищите ход, который убирает все такие ответы.",
      "У красных 3 немедленных выигрышных действия. Безопасный ход только один; не принимайте собственный мат за защиту.",
      "Единственная защита: E8 → F7. После неё у красных нет мата в один ход."
    ],
    "steps": [
      "Серебро: E8 → F7. После этого действия у красных не остаётся немедленного мата — единственная защита найдена."
    ],
    "idea": "Сначала мысленно передайте ход красным и найдите их немедленные выигрыши. Затем проверьте каждый свой ход: подходят только действие, после которого не остаётся ни одного такого ответа."
  },
  {
    "id": "defense-02-защита-у-анкх-клетки",
    "title": "Защита у анкх-клетки",
    "category": "defense",
    "categoryLabel": "Единственная защита",
    "goalType": "defense",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": null,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": 2,
    "expectedSafeActions": 1,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Найдите единственную защиту от мата в 1. В исходной позиции у красных есть 2 немедленных выигрышных действия; после вашего хода их не должно остаться. Сам мат здесь не является целью.",
    "shortGoal": "1 ход · единственная защита",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "B1",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "C1",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "E3",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "E4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "H2",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "A1",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "B1",
        "to": "B2"
      }
    ],
    "notation": [
      "B1 → B2"
    ],
    "hints": [
      "Представьте, что сейчас ходят красные. Сначала найдите их немедленный мат, затем ищите ход, который убирает все такие ответы.",
      "У красных 2 немедленных выигрышных действия. Безопасный ход только один; не принимайте собственный мат за защиту.",
      "Единственная защита: B1 → B2. После неё у красных нет мата в один ход."
    ],
    "steps": [
      "Серебро: B1 → B2. После этого действия у красных не остаётся немедленного мата — единственная защита найдена."
    ],
    "idea": "Сначала мысленно передайте ход красным и найдите их немедленные выигрыши. Затем проверьте каждый свой ход: подходят только действие, после которого не остаётся ни одного такого ответа."
  },
  {
    "id": "defense-03-уход-с-j8",
    "title": "Уход с J8",
    "category": "defense",
    "categoryLabel": "Единственная защита",
    "goalType": "defense",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": null,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": 2,
    "expectedSafeActions": 1,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Найдите единственную защиту от мата в 1. В исходной позиции у красных есть 2 немедленных выигрышных действия; после вашего хода их не должно остаться. Сам мат здесь не является целью.",
    "shortGoal": "1 ход · единственная защита",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "J8",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "C3",
        "owner": "red",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "E2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "I4",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "F5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "F3",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "I8",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "F6",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "J8",
        "to": "J7"
      }
    ],
    "notation": [
      "J8 → J7"
    ],
    "hints": [
      "Представьте, что сейчас ходят красные. Сначала найдите их немедленный мат, затем ищите ход, который убирает все такие ответы.",
      "У красных 2 немедленных выигрышных действия. Безопасный ход только один; не принимайте собственный мат за защиту.",
      "Единственная защита: J8 → J7. После неё у красных нет мата в один ход."
    ],
    "steps": [
      "Серебро: J8 → J7. После этого действия у красных не остаётся немедленного мата — единственная защита найдена."
    ],
    "idea": "Сначала мысленно передайте ход красным и найдите их немедленные выигрыши. Затем проверьте каждый свой ход: подходят только действие, после которого не остаётся ни одного такого ответа."
  },
  {
    "id": "defense-04-щит-на-h8",
    "title": "Щит на H8",
    "category": "defense",
    "categoryLabel": "Единственная защита",
    "goalType": "defense",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": null,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": 2,
    "expectedSafeActions": 1,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Найдите единственную защиту от мата в 1. В исходной позиции у красных есть 2 немедленных выигрышных действия; после вашего хода их не должно остаться. Сам мат здесь не является целью.",
    "shortGoal": "1 ход · единственная защита",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "H8",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "C1",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "D4",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "F1",
        "owner": "silver",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "E7",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "H4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "E6",
        "owner": "red",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "B6",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "H5",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "anubis",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "H8",
        "to": "G7"
      }
    ],
    "notation": [
      "H8 → G7"
    ],
    "hints": [
      "Представьте, что сейчас ходят красные. Сначала найдите их немедленный мат, затем ищите ход, который убирает все такие ответы.",
      "У красных 2 немедленных выигрышных действия. Безопасный ход только один; не принимайте собственный мат за защиту.",
      "Единственная защита: H8 → G7. После неё у красных нет мата в один ход."
    ],
    "steps": [
      "Серебро: H8 → G7. После этого действия у красных не остаётся немедленного мата — единственная защита найдена."
    ],
    "idea": "Сначала мысленно передайте ход красным и найдите их немедленные выигрыши. Затем проверьте каждый свой ход: подходят только действие, после которого не остаётся ни одного такого ответа."
  },
  {
    "id": "defense-05-точный-шаг-b8",
    "title": "Точный шаг B8",
    "category": "defense",
    "categoryLabel": "Единственная защита",
    "goalType": "defense",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 1,
    "expectedMinimalMoves": null,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": 2,
    "expectedSafeActions": 1,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Найдите единственную защиту от мата в 1. В исходной позиции у красных есть 2 немедленных выигрышных действия; после вашего хода их не должно остаться. Сам мат здесь не является целью.",
    "shortGoal": "1 ход · единственная защита",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "B8",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "D2",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "G4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "H1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "H5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "B5",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "G7",
        "owner": "red",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "H4",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "A5",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "B8",
        "to": "C7"
      }
    ],
    "notation": [
      "B8 → C7"
    ],
    "hints": [
      "Представьте, что сейчас ходят красные. Сначала найдите их немедленный мат, затем ищите ход, который убирает все такие ответы.",
      "У красных 2 немедленных выигрышных действия. Безопасный ход только один; не принимайте собственный мат за защиту.",
      "Единственная защита: B8 → C7. После неё у красных нет мата в один ход."
    ],
    "steps": [
      "Серебро: B8 → C7. После этого действия у красных не остаётся немедленного мата — единственная защита найдена."
    ],
    "idea": "Сначала мысленно передайте ход красным и найдите их немедленные выигрыши. Затем проверьте каждый свой ход: подходят только действие, после которого не остаётся ни одного такого ответа."
  },
  {
    "id": "double-01-два-уха",
    "title": "Два уха",
    "category": "double",
    "categoryLabel": "Двойная угроза · мат в 2",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": 2,
    "expectedThreats": 30,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Создайте двойную угрозу и форсированный мат в 2 действия серебра. После первого хода существует 30 немедленных выигрышных продолжения, но красные могут ответить только одним действием.",
    "shortGoal": "Двойная угроза · мат в 2 · 30 угрозы",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "E6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "I7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "J7",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "F7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "D8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "I2",
        "owner": "silver",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "C8",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "G4",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J7",
        "side": -1
      },
      {
        "kind": "move",
        "from": "G4",
        "to": "G5"
      },
      {
        "kind": "rotate",
        "at": "I2",
        "side": -1
      }
    ],
    "notation": [
      "J7 ↺",
      "G4 → G5",
      "I2 ↺"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "После правильного первого хода возникнет 30 немедленные угрозы. Проверьте, может ли один ответ красных снять обе.",
      "Главный вариант: J7 ↺ · G4 → G5 · I2 ↺."
    ],
    "steps": [
      "Серебро: J7 ↺. Уничтожено: 1 · J3",
      "Красные: G4 → G5. Уничтожено: 1 · C8",
      "Серебро: I2 ↺. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Ключ — не просто два выигрышных хода в воображаемой позиции, а невозможность красных парировать обе угрозы одним ответом. Финал проверен против каждой легальной защиты."
  },
  {
    "id": "double-02-угроза-из-угла",
    "title": "Угроза из угла",
    "category": "double",
    "categoryLabel": "Двойная угроза · мат в 2",
    "goalType": "forced",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": 1,
    "expectedThreats": 2,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Создайте двойную угрозу и форсированный мат в 2 действия серебра. После первого хода существует 2 немедленных выигрышных продолжения, но красные могут ответить только одним действием.",
    "shortGoal": "Двойная угроза · мат в 2 · 2 угрозы",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "H6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "D1",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "F1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "F2",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "J2",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "E8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "G1",
        "owner": "silver",
        "type": "anubis",
        "dir": "S"
      },
      {
        "square": "I4",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "F5",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": -1
      },
      {
        "kind": "move",
        "from": "D1",
        "to": "D2"
      },
      {
        "kind": "swap",
        "from": "F2",
        "to": "F1"
      }
    ],
    "notation": [
      "J1 ↺",
      "D1 → D2",
      "F2 ⇄ F1"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "После правильного первого хода возникнет 2 немедленные угрозы. Проверьте, может ли один ответ красных снять обе.",
      "Главный вариант: J1 ↺ · D1 → D2 · F2 ⇄ F1."
    ],
    "steps": [
      "Серебро: J1 ↺. Уничтожено: 1 · G1",
      "Красные: D1 → D2. Луч ушёл за пределы поля",
      "Серебро: F2 ⇄ F1. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Ключ — не просто два выигрышных хода в воображаемой позиции, а невозможность красных парировать обе угрозы одним ответом. Финал проверен против каждой легальной защиты."
  },
  {
    "id": "double-03-развилка-d2",
    "title": "Развилка D2",
    "category": "double",
    "categoryLabel": "Двойная угроза · мат в 2",
    "goalType": "forced",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": 2,
    "expectedThreats": 2,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Создайте двойную угрозу и форсированный мат в 2 действия серебра. После первого хода существует 2 немедленных выигрышных продолжения, но красные могут ответить только одним действием.",
    "shortGoal": "Двойная угроза · мат в 2 · 2 угрозы",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "B4",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "D6",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "B5",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "B7",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "D2",
        "side": -1
      },
      {
        "kind": "move",
        "from": "B5",
        "to": "B6"
      },
      {
        "kind": "move",
        "from": "D2",
        "to": "D3"
      }
    ],
    "notation": [
      "D2 ↺",
      "B5 → B6",
      "D2 → D3"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "После правильного первого хода возникнет 2 немедленные угрозы. Проверьте, может ли один ответ красных снять обе.",
      "Главный вариант: D2 ↺ · B5 → B6 · D2 → D3."
    ],
    "steps": [
      "Серебро: D2 ↺. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: B5 → B6. Луч ушёл за пределы поля",
      "Серебро: D2 → D3. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Ключ — не просто два выигрышных хода в воображаемой позиции, а невозможность красных парировать обе угрозы одним ответом. Финал проверен против каждой легальной защиты."
  },
  {
    "id": "double-04-два-маршрута-к-h2",
    "title": "Два маршрута к H2",
    "category": "double",
    "categoryLabel": "Двойная угроза · мат в 2",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": 2,
    "expectedThreats": 2,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Создайте двойную угрозу и форсированный мат в 2 действия серебра. После первого хода существует 2 немедленных выигрышных продолжения, но красные могут ответить только одним действием.",
    "shortGoal": "Двойная угроза · мат в 2 · 2 угрозы",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "B3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "H2",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "I4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "I3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "F5",
        "owner": "silver",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "B7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "E2",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F4",
        "owner": "red",
        "type": "scarab",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "I4",
        "to": "J3"
      },
      {
        "kind": "move",
        "from": "E2",
        "to": "E3"
      },
      {
        "kind": "move",
        "from": "I3",
        "to": "H3"
      }
    ],
    "notation": [
      "I4 → J3",
      "E2 → E3",
      "I3 → H3"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "После правильного первого хода возникнет 2 немедленные угрозы. Проверьте, может ли один ответ красных снять обе.",
      "Главный вариант: I4 → J3 · E2 → E3 · I3 → H3."
    ],
    "steps": [
      "Серебро: I4 → J3. Луч ушёл за пределы поля Отражений: 2.",
      "Красные: E2 → E3. Уничтожено: 1 · D8",
      "Серебро: I3 → H3. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Ключ — не просто два выигрышных хода в воображаемой позиции, а невозможность красных парировать обе угрозы одним ответом. Финал проверен против каждой легальной защиты."
  },
  {
    "id": "double-05-двойной-коридор",
    "title": "Двойной коридор",
    "category": "double",
    "categoryLabel": "Двойная угроза · мат в 2",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": 1,
    "expectedThreats": 2,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Создайте двойную угрозу и форсированный мат в 2 действия серебра. После первого хода существует 2 немедленных выигрышных продолжения, но красные могут ответить только одним действием.",
    "shortGoal": "Двойная угроза · мат в 2 · 2 угрозы",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "F5",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "D5",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "J4",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "B5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "I7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "A6",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "D7",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "C2",
        "to": "D3"
      },
      {
        "kind": "move",
        "from": "A6",
        "to": "B7"
      },
      {
        "kind": "move",
        "from": "D3",
        "to": "D4"
      }
    ],
    "notation": [
      "C2 → D3",
      "A6 → B7",
      "D3 → D4"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "После правильного первого хода возникнет 2 немедленные угрозы. Проверьте, может ли один ответ красных снять обе.",
      "Главный вариант: C2 → D3 · A6 → B7 · D3 → D4."
    ],
    "steps": [
      "Серебро: C2 → D3. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: A6 → B7. Луч ушёл за пределы поля",
      "Серебро: D3 → D4. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Ключ — не просто два выигрышных хода в воображаемой позиции, а невозможность красных парировать обе угрозы одним ответом. Финал проверен против каждой легальной защиты."
  },
  {
    "id": "mechanism-01-дружественный-обмен",
    "title": "Дружественный обмен",
    "category": "mechanism",
    "categoryLabel": "Механика классики · дружественный обмен скарабея",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": "swap",
    "sacrificed": null,
    "goal": "Обмен разрешён только между своими фигурами: скарабей меняется с соседней своей пирамидой или Анубисом. В этой линии обмен меняет геометрию и сохраняет форсированный мат. Цель этюда — форсированный мат в 2 действия серебра с использованием этой механики.",
    "shortGoal": "дружественный обмен скарабея · мат в 2",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "E7",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "E8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "G3",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "H3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "J8",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "G5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C6",
        "owner": "silver",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "H2",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "G8",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "swap",
        "from": "G3",
        "to": "H3"
      },
      {
        "kind": "rotate",
        "at": "A8",
        "side": 1
      },
      {
        "kind": "rotate",
        "at": "C2",
        "side": -1
      }
    ],
    "notation": [
      "G3 ⇄ H3",
      "A8 ↻",
      "C2 ↺"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Особенность этюда: дружественный обмен скарабея. Ищите действие, которое использует именно это правило.",
      "Главный вариант: G3 ⇄ H3 · A8 ↻ · C2 ↺."
    ],
    "steps": [
      "Серебро: G3 ⇄ H3. Уничтожено: 1 · G8 Отражений: 1.",
      "Красные: A8 ↻. Луч ушёл за пределы поля",
      "Серебро: C2 ↺. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Обмен разрешён только между своими фигурами: скарабей меняется с соседней своей пирамидой или Анубисом. В этой линии обмен меняет геометрию и сохраняет форсированный мат."
  },
  {
    "id": "mechanism-02-обмен-с-отсрочкой",
    "title": "Обмен с отсрочкой",
    "category": "mechanism",
    "categoryLabel": "Механика классики · дружественный обмен скарабея",
    "goalType": "forced",
    "difficulty": 3,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": 3,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": "swap",
    "sacrificed": null,
    "goal": "Обмен разрешён только между своими фигурами: скарабей меняется с соседней своей пирамидой или Анубисом. В этой линии обмен меняет геометрию и сохраняет форсированный мат. Цель этюда — форсированный мат в 3 действия серебра с использованием этой механики.",
    "shortGoal": "дружественный обмен скарабея · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "E1",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "I4",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "H2",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "I2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "D7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C8",
        "owner": "silver",
        "type": "scarab",
        "dir": "N"
      },
      {
        "square": "G2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "A6",
        "owner": "red",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "A3",
        "owner": "red",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "B2",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      }
    ],
    "solution": [
      {
        "kind": "swap",
        "from": "H2",
        "to": "I2"
      },
      {
        "kind": "move",
        "from": "B2",
        "to": "B3"
      },
      {
        "kind": "move",
        "from": "I2",
        "to": "J2"
      },
      {
        "kind": "move",
        "from": "A3",
        "to": "A4"
      },
      {
        "kind": "move",
        "from": "H2",
        "to": "I2"
      }
    ],
    "notation": [
      "H2 ⇄ I2",
      "B2 → B3",
      "I2 → J2",
      "A3 → A4",
      "H2 → I2"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Особенность этюда: дружественный обмен скарабея. Ищите действие, которое использует именно это правило.",
      "Главный вариант: H2 ⇄ I2 · B2 → B3 · I2 → J2 · A3 → A4 · H2 → I2."
    ],
    "steps": [
      "Серебро: H2 ⇄ I2. Луч ушёл за пределы поля",
      "Красные: B2 → B3. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: I2 → J2. Луч ушёл за пределы поля Отражений: 2.",
      "Красные: A3 → A4. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: H2 → I2. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Обмен разрешён только между своими фигурами: скарабей меняется с соседней своей пирамидой или Анубисом. В этой линии обмен меняет геометрию и сохраняет форсированный мат."
  },
  {
    "id": "mechanism-03-фронт-анубиса",
    "title": "Фронт Анубиса",
    "category": "mechanism",
    "categoryLabel": "Механика классики · фронтальный щит Анубиса",
    "goalType": "forced",
    "difficulty": 4,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": "anubis",
    "sacrificed": null,
    "goal": "Фронтальный щит Анубиса поглощает лазер, а боковые и тыльные стороны уязвимы. В главном варианте серебро специально использует это поглощение перед финальным матом. Цель этюда — форсированный мат в 3 действия серебра с использованием этой механики.",
    "shortGoal": "фронтальный щит Анубиса · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "I4",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "F7",
        "owner": "red",
        "type": "pharaoh",
        "dir": "N"
      },
      {
        "square": "C8",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "H6",
        "owner": "silver",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "I5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "D1",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "A5",
        "owner": "red",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "A3",
        "owner": "red",
        "type": "scarab",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "I5",
        "to": "J6"
      },
      {
        "kind": "move",
        "from": "F7",
        "to": "F8"
      },
      {
        "kind": "move",
        "from": "J6",
        "to": "J7"
      },
      {
        "kind": "rotate",
        "at": "A8",
        "side": 1
      },
      {
        "kind": "move",
        "from": "J7",
        "to": "J8"
      }
    ],
    "notation": [
      "I5 → J6",
      "F7 → F8",
      "J6 → J7",
      "A8 ↻",
      "J7 → J8"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Особенность этюда: фронтальный щит Анубиса. Ищите действие, которое использует именно это правило.",
      "Главный вариант: I5 → J6 · F7 → F8 · J6 → J7 · A8 ↻ · J7 → J8."
    ],
    "steps": [
      "Серебро: I5 → J6. Щит Анубиса держит · H6 Отражений: 1.",
      "Красные: F7 → F8. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: J6 → J7. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: A8 ↻. Уничтожено: 1 · A5",
      "Серебро: J7 → J8. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Фронтальный щит Анубиса поглощает лазер, а боковые и тыльные стороны уязвимы. В главном варианте серебро специально использует это поглощение перед финальным матом."
  },
  {
    "id": "mechanism-04-темп-сфинкса",
    "title": "Темп сфинкса",
    "category": "mechanism",
    "categoryLabel": "Механика классики · поворот сфинкса",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 2,
    "expectedMinimalMoves": 2,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": "sphinx",
    "sacrificed": null,
    "goal": "Сфинкс не ходит по полю, но его поворот меняет направление обязательного выстрела. Найдите темп, после которого построенная ранее ловушка закрывается. Цель этюда — форсированный мат в 2 действия серебра с использованием этой механики.",
    "shortGoal": "поворот сфинкса · мат в 2",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "I6",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "D8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "J7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "F3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "B2",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "A1",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "G1",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      },
      {
        "kind": "rotate",
        "at": "A1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "J7",
        "to": "J8"
      }
    ],
    "notation": [
      "J1 ↻",
      "A1 ↻",
      "J7 → J8"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Особенность этюда: поворот сфинкса. Ищите действие, которое использует именно это правило.",
      "Главный вариант: J1 ↻ · A1 ↻ · J7 → J8."
    ],
    "steps": [
      "Серебро: J1 ↻. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: A1 ↻. Уничтожено: 1 · A1",
      "Серебро: J7 → J8. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Сфинкс не ходит по полю, но его поворот меняет направление обязательного выстрела. Найдите темп, после которого построенная ранее ловушка закрывается."
  },
  {
    "id": "mechanism-05-анкх-клетка-b1",
    "title": "Анкх-клетка B1",
    "category": "mechanism",
    "categoryLabel": "Механика классики · ограниченная зона",
    "goalType": "forced",
    "difficulty": 2,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 3,
    "expectedMinimalMoves": 3,
    "expectedRootWinningActions": null,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": "zone",
    "sacrificed": null,
    "goal": "Серебро может входить только на свои анкх-клетки, красные — только на свои глаза Хора. В решении используется легальный вход серебра в собственную ограниченную зону. Цель этюда — форсированный мат в 3 действия серебра с использованием этой механики.",
    "shortGoal": "ограниченная зона · мат в 3",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "S"
      },
      {
        "square": "E3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "B6",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "F5",
        "owner": "silver",
        "type": "pyramid",
        "dir": "W"
      },
      {
        "square": "G8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "S"
      },
      {
        "square": "C2",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "C5",
        "owner": "red",
        "type": "anubis",
        "dir": "N"
      },
      {
        "square": "H8",
        "owner": "red",
        "type": "scarab",
        "dir": "E"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "C2",
        "side": -1
      },
      {
        "kind": "move",
        "from": "C5",
        "to": "B4"
      },
      {
        "kind": "move",
        "from": "C2",
        "to": "B1"
      },
      {
        "kind": "move",
        "from": "B6",
        "to": "B7"
      },
      {
        "kind": "rotate",
        "at": "E3",
        "side": -1
      }
    ],
    "notation": [
      "C2 ↺",
      "C5 → B4",
      "C2 → B1",
      "B6 → B7",
      "E3 ↺"
    ],
    "hints": [
      "После каждого действия сфинкс стреляет автоматически. Сначала просчитайте обязательный луч, потом уже оценивайте позицию.",
      "Особенность этюда: ограниченная зона. Ищите действие, которое использует именно это правило.",
      "Главный вариант: C2 ↺ · C5 → B4 · C2 → B1 · B6 → B7 · E3 ↺."
    ],
    "steps": [
      "Серебро: C2 ↺. Луч ушёл за пределы поля",
      "Красные: C5 → B4. Луч ушёл за пределы поля",
      "Серебро: C2 → B1. Уничтожено: 1 · B4 Отражений: 1.",
      "Красные: B6 → B7. Луч ушёл за пределы поля",
      "Серебро: E3 ↺. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Серебро может входить только на свои анкх-клетки, красные — только на свои глаза Хора. В решении используется легальный вход серебра в собственную ограниченную зону."
  },
  {
    "id": "master-7401-0",
    "title": "Два скарабея",
    "category": "master",
    "categoryLabel": "Мастер · мат в 4",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 4,
    "expectedMinimalMoves": 4,
    "expectedRootWinningActions": 1,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 4 действия серебра. Каждый легальный ответ красных включён в проверку; после каждого полухода сфинкс обязательно стреляет.",
    "shortGoal": "Мат в 4 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "N"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "D3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "F3",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "I7",
        "owner": "silver",
        "type": "scarab",
        "dir": "S"
      },
      {
        "square": "G5",
        "owner": "silver",
        "type": "scarab",
        "dir": "E"
      },
      {
        "square": "D2",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "G3",
        "owner": "red",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "A7",
        "owner": "red",
        "type": "scarab",
        "dir": "S"
      }
    ],
    "solution": [
      {
        "kind": "move",
        "from": "I7",
        "to": "J6"
      },
      {
        "kind": "move",
        "from": "F3",
        "to": "E3"
      },
      {
        "kind": "move",
        "from": "J6",
        "to": "J5"
      },
      {
        "kind": "move",
        "from": "E3",
        "to": "E2"
      },
      {
        "kind": "move",
        "from": "G5",
        "to": "F5"
      },
      {
        "kind": "move",
        "from": "E2",
        "to": "E3"
      },
      {
        "kind": "move",
        "from": "F5",
        "to": "E5"
      }
    ],
    "notation": [
      "I7 → J6",
      "F3 → E3",
      "J6 → J5",
      "E3 → E2",
      "G5 → F5",
      "E2 → E3",
      "F5 → E5"
    ],
    "hints": [
      "Сначала проследите обязательный луч после каждого полухода и найдите фигуры, которые могут открыть путь к фараону.",
      "Ищите первый ход, который сохраняет выигрыш против любого легального ответа красных, а не только против приведённого главного варианта.",
      "Один главный вариант: I7 → J6 · F3 → E3 · J6 → J5 · E3 → E2 · G5 → F5 · E2 → E3 · F5 → E5. Красные могут выбрать и другие защиты."
    ],
    "steps": [
      "Серебро: I7 → J6. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: F3 → E3. Луч ушёл за пределы поля",
      "Серебро: J6 → J5. Уничтожено: 1 · G3 Отражений: 2.",
      "Красные: E3 → E2. Луч ушёл за пределы поля",
      "Серебро: G5 → F5. Луч ушёл за пределы поля Отражений: 2.",
      "Красные: E2 → E3. Луч ушёл за пределы поля",
      "Серебро: F5 → E5. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Мат за четыре действия подтверждён перебором всех защит и независимой проверкой отсутствия форсированного мата за три. Авторская линия показывает только один из возможных ответов красных."
  },
  {
    "id": "master-7401-1",
    "title": "Зеркало на краю",
    "category": "master",
    "categoryLabel": "Мастер · мат в 4",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 4,
    "expectedMinimalMoves": 4,
    "expectedRootWinningActions": 2,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 4 действия серебра. Каждый легальный ответ красных включён в проверку; после каждого полухода сфинкс обязательно стреляет.",
    "shortGoal": "Мат в 4 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "H3",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "W"
      },
      {
        "square": "I8",
        "owner": "red",
        "type": "pharaoh",
        "dir": "S"
      },
      {
        "square": "J8",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "H7",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C4",
        "owner": "silver",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "C8",
        "owner": "silver",
        "type": "scarab",
        "dir": "W"
      },
      {
        "square": "F2",
        "owner": "red",
        "type": "pyramid",
        "dir": "N"
      },
      {
        "square": "H8",
        "owner": "red",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "H2",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "I8",
        "to": "I7"
      },
      {
        "kind": "move",
        "from": "H7",
        "to": "I6"
      },
      {
        "kind": "rotate",
        "at": "A8",
        "side": 1
      },
      {
        "kind": "rotate",
        "at": "I6",
        "side": 1
      },
      {
        "kind": "move",
        "from": "F2",
        "to": "F3"
      },
      {
        "kind": "move",
        "from": "I6",
        "to": "J7"
      }
    ],
    "notation": [
      "J1 ↻",
      "I8 → I7",
      "H7 → I6",
      "A8 ↻",
      "I6 ↻",
      "F2 → F3",
      "I6 → J7"
    ],
    "hints": [
      "Сначала проследите обязательный луч после каждого полухода и найдите фигуры, которые могут открыть путь к фараону.",
      "Ищите первый ход, который сохраняет выигрыш против любого легального ответа красных, а не только против приведённого главного варианта.",
      "Один главный вариант: J1 ↻ · I8 → I7 · H7 → I6 · A8 ↻ · I6 ↻ · F2 → F3 · I6 → J7. Красные могут выбрать и другие защиты."
    ],
    "steps": [
      "Серебро: J1 ↻. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: I8 → I7. Луч ушёл за пределы поля Отражений: 1.",
      "Серебро: H7 → I6. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: A8 ↻. Луч ушёл за пределы поля",
      "Серебро: I6 ↻. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: F2 → F3. Луч ушёл за пределы поля",
      "Серебро: I6 → J7. Фараон красных поражён Отражений: 1."
    ],
    "idea": "Мат за четыре действия подтверждён перебором всех защит и независимой проверкой отсутствия форсированного мата за три. Авторская линия показывает только один из возможных ответов красных."
  },
  {
    "id": "master-7401-2",
    "title": "Замок у фараона",
    "category": "master",
    "categoryLabel": "Мастер · мат в 4",
    "goalType": "forced",
    "difficulty": 5,
    "solver": "silver",
    "current": "silver",
    "maxSolverMoves": 4,
    "expectedMinimalMoves": 4,
    "expectedRootWinningActions": 2,
    "expectedThreats": null,
    "expectedReflections": null,
    "reflectionPath": "",
    "initialThreats": null,
    "expectedSafeActions": null,
    "mechanic": null,
    "sacrificed": null,
    "goal": "Форсированный мат ровно в 4 действия серебра. Каждый легальный ответ красных включён в проверку; после каждого полухода сфинкс обязательно стреляет.",
    "shortGoal": "Мат в 4 · все защиты проверены",
    "pieces": [
      {
        "square": "J1",
        "owner": "silver",
        "type": "sphinx",
        "dir": "W"
      },
      {
        "square": "A8",
        "owner": "red",
        "type": "sphinx",
        "dir": "E"
      },
      {
        "square": "B2",
        "owner": "silver",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "D2",
        "owner": "red",
        "type": "pharaoh",
        "dir": "E"
      },
      {
        "square": "J3",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "E1",
        "owner": "silver",
        "type": "pyramid",
        "dir": "E"
      },
      {
        "square": "C6",
        "owner": "silver",
        "type": "anubis",
        "dir": "E"
      },
      {
        "square": "B4",
        "owner": "red",
        "type": "anubis",
        "dir": "W"
      },
      {
        "square": "I4",
        "owner": "red",
        "type": "pyramid",
        "dir": "W"
      }
    ],
    "solution": [
      {
        "kind": "rotate",
        "at": "J1",
        "side": 1
      },
      {
        "kind": "move",
        "from": "D2",
        "to": "E2"
      },
      {
        "kind": "rotate",
        "at": "J3",
        "side": 1
      },
      {
        "kind": "move",
        "from": "E2",
        "to": "D1"
      },
      {
        "kind": "move",
        "from": "E1",
        "to": "D2"
      },
      {
        "kind": "move",
        "from": "D1",
        "to": "E2"
      },
      {
        "kind": "move",
        "from": "D2",
        "to": "E3"
      }
    ],
    "notation": [
      "J1 ↻",
      "D2 → E2",
      "J3 ↻",
      "E2 → D1",
      "E1 → D2",
      "D1 → E2",
      "D2 → E3"
    ],
    "hints": [
      "Сначала проследите обязательный луч после каждого полухода и найдите фигуры, которые могут открыть путь к фараону.",
      "Ищите первый ход, который сохраняет выигрыш против любого легального ответа красных, а не только против приведённого главного варианта.",
      "Один главный вариант: J1 ↻ · D2 → E2 · J3 ↻ · E2 → D1 · E1 → D2 · D1 → E2 · D2 → E3. Красные могут выбрать и другие защиты."
    ],
    "steps": [
      "Серебро: J1 ↻. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: D2 → E2. Луч ушёл за пределы поля",
      "Серебро: J3 ↻. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: E2 → D1. Луч ушёл за пределы поля",
      "Серебро: E1 → D2. Луч ушёл за пределы поля Отражений: 1.",
      "Красные: D1 → E2. Луч ушёл за пределы поля",
      "Серебро: D2 → E3. Фараон красных поражён Отражений: 2."
    ],
    "idea": "Мат за четыре действия подтверждён перебором всех защит и независимой проверкой отсутствия форсированного мата за три. Авторская линия показывает только один из возможных ответов красных."
  }
];

export function getPuzzleById(id) {
  return PUZZLES.find((puzzle) => puzzle.id === id) || null;
}
