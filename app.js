class OldEventsAPI {
  getEvents(callback) {
    setTimeout(() => {
      const events = [
        { id: 1, title: "Концерт The Weeknd", type: "concert", price: 1200, date: "2025-12-10", available: 50 },
        { id: 2, title: "Театр: Ревізор", type: "theatre", price: 600, date: "2025-11-30", available: 20 },
        { id: 3, title: "Кіно: Dune 3", type: "cinema", price: 250, date: "2025-11-25", available: 100 },
        { id: 4, title: "Концерт Imagine Dragons", type: "concert", price: 1500, date: "2026-01-05", available: 10 },
        { id: 5, title: "Кіно: Marvel Saga", type: "cinema", price: 300, date: "2025-11-28", available: 80 }
      ];
      callback(events);
    }, 400); 
  }
}

class EventsAPIAdapter {
  constructor(oldApi) {
    this.oldApi = oldApi;
  }

  async fetchEvents() {
    return new Promise((resolve, reject) => {
      this.oldApi.getEvents((data) => {
        if (data) resolve(data);
        else reject(new Error("Не вдалося отримати події"));
      });
    });
  }
}

class EventsCache {
  constructor(apiAdapter) {
    this.apiAdapter = apiAdapter;
    this.cache = null;
  }

  async getEvents(forceRefresh = false) {
    if (!forceRefresh && this.cache) {
      console.log("⚡ Події взято з кешу");
      return this.cache;
    }
    console.log("🌐 Завантаження подій з API...");
    const events = await this.apiAdapter.fetchEvents();
    this.cache = events;
    return events;
  }

  clearCache() {
    this.cache = null;
  }
}

function logDecorator(fn, name = fn.name) {
  return async function (...args) {
    console.log(`📥 Виклик ${name} з аргументами:`, args);
    const result = await fn.apply(this, args);
    console.log(`📤 Результат ${name}:`, result);
    return result;
  };
}
class TicketStore {
  constructor(eventsCache) {
    this.eventsCache = eventsCache;
    this.events = [];
    this.subscribers = []; 
  }

  subscribe(callback) {
    this.subscribers.push(callback);
  }

  notify(eventType, payload) {
    this.subscribers.forEach(cb => cb(eventType, payload));
  }

  async loadEvents() {
    this.events = await this.eventsCache.getEvents();
    return this.events;
  }

  filterByType(type) {
    if (!type || type === "all") return this.events;
    return this.events.filter(e => e.type === type);
  }

  sortBy(field, direction = "asc") {
    const sorted = [...this.events].sort((a, b) => {
      if (field === "date") {
        const da = new Date(a.date);
        const db = new Date(b.date);
        return direction === "asc" ? da - db : db - da;
      }
      if (field === "price") {
        return direction === "asc" ? a.price - b.price : b.price - a.price;
      }
      return 0;
    });
    return sorted;
  }
  async buyTicket(eventId, user) {
    const event = this.events.find(e => e.id === eventId);
    if (!event) throw new Error("Подія не знайдена");
    if (event.available <= 0) throw new Error("Квитків більше немає");

    event.available -= 1;

    const order = {
      user,
      eventId: event.id,
      title: event.title,
      price: event.price,
      date: event.date,
      createdAt: new Date().toISOString()
    };

    this.notify("ticketPurchased", order);

    return order;
  }
}

const oldApi = new OldEventsAPI();
const adapter = new EventsAPIAdapter(oldApi);
const cache = new EventsCache(adapter);
const store = new TicketStore(cache);

store.buyTicket = logDecorator(store.buyTicket.bind(store), "buyTicket");

store.subscribe((eventType, payload) => {
  if (eventType === "ticketPurchased") {
    console.log(`🔔 Сповіщення: Куплено квиток на "${payload.title}" для користувача ${payload.user}`);
  }
});

(async function demo() {
  console.log("=== 1. Завантажуємо події ===");
  const events = await store.loadEvents();
  console.log("Усі події:", events);

  console.log("\n=== 2. Фільтрація: тільки концерти ===");
  console.log(store.filterByType("concert"));

  console.log("\n=== 3. Сортування за ціною (спадання) ===");
  console.log(store.sortBy("price", "desc"));

  console.log("\n=== 4. Купівля квитка ===");
  try {
    const order = await store.buyTicket(1, "andrian_user");
    console.log("✅ Замовлення створено:", order);
  } catch (err) {
    console.error("❌ Помилка купівлі:", err.message);
  }

  console.log("\n=== 5. Повторне завантаження (має взяти з кешу) ===");
  await store.loadEvents();

  console.log("\n=== 6. Статус подій після купівлі ===");
  console.log(store.events);
})();
