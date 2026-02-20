(() => {
  const form = document.getElementById("transaction-form");
  const listEl = document.getElementById("transaction-list");
  const incomeTotalEl = document.getElementById("income-total");
  const expenseTotalEl = document.getElementById("expense-total");
  const balanceTotalEl = document.getElementById("balance-total");
  const clearAllBtn = document.getElementById("clear-all");

  const storageKey = "simple-finance-tracker-transactions";
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  let transactions = loadTransactions();

  function loadTransactions() {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTransactions() {
    localStorage.setItem(storageKey, JSON.stringify(transactions));
  }

  function formatAmount(value, type) {
    const sign = type === "expense" ? "-" : "+";
    return `${sign}${currency.format(value)}`;
  }

  function updateSummary() {
    let income = 0;
    let expense = 0;

    for (const tx of transactions) {
      if (tx.type === "income") {
        income += tx.amount;
      } else {
        expense += tx.amount;
      }
    }

    const balance = income - expense;
    incomeTotalEl.textContent = currency.format(income);
    expenseTotalEl.textContent = currency.format(expense);
    balanceTotalEl.textContent = currency.format(balance);
  }

  function removeTransaction(id) {
    transactions = transactions.filter((tx) => tx.id !== id);
    saveTransactions();
    render();
  }

  function renderList() {
    listEl.innerHTML = "";

    if (transactions.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "No transactions yet. Add your first item above.";
      listEl.append(empty);
      return;
    }

    const ordered = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

    for (const tx of ordered) {
      const item = document.createElement("li");
      item.className = `tx-item ${tx.type}`;

      const top = document.createElement("div");
      top.className = "tx-top";

      const description = document.createElement("strong");
      description.textContent = tx.description;

      const amount = document.createElement("span");
      amount.textContent = formatAmount(tx.amount, tx.type);

      const details = document.createElement("p");
      details.className = "tx-meta";
      details.textContent = `${tx.category} | ${tx.date}`;

      const remove = document.createElement("button");
      remove.className = "tx-delete";
      remove.type = "button";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => removeTransaction(tx.id));

      top.append(description, amount);
      item.append(top, details, remove);
      listEl.append(item);
    }
  }

  function render() {
    renderList();
    updateSummary();
  }

  function readFormData() {
    const formData = new FormData(form);
    const description = String(formData.get("description")).trim();
    const category = String(formData.get("category")).trim();
    const type = String(formData.get("type"));
    const date = String(formData.get("date"));
    const amount = Number(formData.get("amount"));

    if (!description || !category || !date || !Number.isFinite(amount) || amount <= 0) {
      return null;
    }

    if (type !== "income" && type !== "expense") {
      return null;
    }

    return {
      id: crypto.randomUUID(),
      description,
      category,
      type,
      date,
      amount,
    };
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const tx = readFormData();
    if (!tx) {
      return;
    }

    transactions.push(tx);
    saveTransactions();
    form.reset();
    document.getElementById("date").valueAsDate = new Date();
    render();
  });

  clearAllBtn.addEventListener("click", () => {
    transactions = [];
    saveTransactions();
    render();
  });

  document.getElementById("date").valueAsDate = new Date();
  render();
})();
