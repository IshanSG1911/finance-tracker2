/**
 * Apex Ledger - Application Script
 * Controls transaction management, local storage, circular progress SVG,
 * canvas donut chart drawing, and savings simulator projection chart.
 */

// --- Base State & Configuration ---
const STORAGE_KEYS = {
    EXPENSES: "apex_expenses",
    BUDGET: "apex_budget"
};

const CATEGORIES = {
    Food: { name: "Food & Dining", color: "#10b981", icon: "fa-utensils" },
    Utilities: { name: "Utilities & Bills", color: "#3b82f6", icon: "fa-file-invoice-dollar" },
    Transportation: { name: "Transportation", color: "#f59e0b", icon: "fa-car" },
    Housing: { name: "Housing & Rent", color: "#ef4444", icon: "fa-house" },
    Entertainment: { name: "Entertainment", color: "#a855f7", icon: "fa-film" },
    Other: { name: "Other Expenses", color: "#64748b", icon: "fa-ellipsis" }
};

let expenses = [];
let budgetLimit = 50000;

// --- DOM References ---
const expenseForm = document.getElementById("expense-form");
const expDesc = document.getElementById("exp-desc");
const expAmount = document.getElementById("exp-amount");
const expCategory = document.getElementById("exp-category");
const expDate = document.getElementById("exp-date");
const expenseList = document.getElementById("expense-list");
const clearAllBtn = document.getElementById("clear-all-btn");

const budgetLimitInput = document.getElementById("budget-limit-input");
const budgetPercentEl = document.getElementById("budget-percent");
const budgetRemainingVal = document.getElementById("budget-remaining-val");
const budgetDialBar = document.getElementById("budget-dial-bar");
const summaryTotal = document.getElementById("summary-total");

// Charts
const categoryCanvas = document.getElementById("category-chart");
const categoryCtx = categoryCanvas.getContext("2d");
const chartLegend = document.getElementById("chart-legend");

const savingsCanvas = document.getElementById("savings-chart");
const savingsCtx = savingsCanvas.getContext("2d");

// Simulator Inputs
const simInitial = document.getElementById("sim-initial");
const simMonthly = document.getElementById("sim-monthly");
const simRate = document.getElementById("sim-rate");
const simYears = document.getElementById("sim-years");

// Simulator Labels
const valSimInitial = document.getElementById("val-sim-initial");
const valSimMonthly = document.getElementById("val-sim-monthly");
const valSimRate = document.getElementById("val-sim-rate");
const valSimYears = document.getElementById("val-sim-years");
const simTotalDeposits = document.getElementById("sim-total-deposits");
const simFutureValue = document.getElementById("sim-future-value");

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
    loadData();
    setDefaultDate();
    initSimulator();
    renderAll();
    
    // Event Listeners
    expenseForm.addEventListener("submit", handleAddExpense);
    clearAllBtn.addEventListener("click", handleClearAll);
    budgetLimitInput.addEventListener("input", handleBudgetChange);
});

// --- Date Utility ---
function setDefaultDate() {
    const today = new Date().toISOString().split('T')[0];
    expDate.value = today;
}

// --- Local Storage Hydration ---
function loadData() {
    const storedExpenses = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    const storedBudget = localStorage.getItem(STORAGE_KEYS.BUDGET);
    
    if (storedExpenses) {
        expenses = JSON.parse(storedExpenses);
    } else {
        // Pre-populate with beautiful Indian family sample data so dashboard looks vivid
        const defaultDate = new Date();
        const year = defaultDate.getFullYear();
        const month = String(defaultDate.getMonth() + 1).padStart(2, '0');
        
        expenses = [
            { id: 1, desc: "House Rent & Maintenance", amount: 18000, category: "Housing", date: `${year}-${month}-01` },
            { id: 2, desc: "Groceries (Mandi & DMart)", amount: 6800, category: "Food", date: `${year}-${month}-04` },
            { id: 3, desc: "Petrol (Activa & Car)", amount: 2500, category: "Transportation", date: `${year}-${month}-06` },
            { id: 4, desc: "Maid & Cook Salary", amount: 4500, category: "Other", date: `${year}-${month}-05` },
            { id: 5, desc: "Electricity Bill (BSES)", amount: 3200, category: "Utilities", date: `${year}-${month}-10` },
            { id: 6, desc: "Jio Fiber & Netflix Recharge", amount: 999, category: "Entertainment", date: `${year}-${month}-12` }
        ];
        saveExpenses();
    }
    
    if (storedBudget) {
        budgetLimit = parseFloat(storedBudget);
        budgetLimitInput.value = budgetLimit;
    } else {
        budgetLimit = 50000;
        budgetLimitInput.value = budgetLimit;
        saveBudget();
    }
}

function saveExpenses() {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
}

function saveBudget() {
    localStorage.setItem(STORAGE_KEYS.BUDGET, budgetLimit);
}

// --- Event Handlers ---
function handleAddExpense(e) {
    e.preventDefault();
    
    const newExpense = {
        id: Date.now(),
        desc: expDesc.value.trim(),
        amount: parseFloat(expAmount.value),
        category: expCategory.value,
        date: expDate.value
    };
    
    expenses.push(newExpense);
    saveExpenses();
    
    // Reset inputs
    expDesc.value = "";
    expAmount.value = "";
    setDefaultDate();
    
    renderAll();
}

function handleDeleteExpense(id) {
    expenses = expenses.filter(exp => exp.id !== id);
    saveExpenses();
    renderAll();
}

function handleClearAll() {
    if (confirm("Are you sure you want to delete all transaction records?")) {
        expenses = [];
        saveExpenses();
        renderAll();
    }
}

function handleBudgetChange(e) {
    const value = parseFloat(e.target.value);
    if (!isNaN(value) && value > 0) {
        budgetLimit = value;
        saveBudget();
        renderAll();
    }
}

// --- Main UI Coordinator ---
function renderAll() {
    renderHistoryList();
    updateBudgetIndicators();
    drawCategoryChart();
    runSavingsSimulation();
}

// --- Render Recent Transactions List ---
function renderHistoryList() {
    expenseList.innerHTML = "";
    
    // Sort transactions by date descending
    const sorted = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    if (sorted.length === 0) {
        expenseList.innerHTML = `<li class="empty-state">No transactions logged yet this month</li>`;
        return;
    }
    
    sorted.forEach(exp => {
        const catInfo = CATEGORIES[exp.category];
        const li = document.createElement("li");
        li.className = "expense-item";
        li.innerHTML = `
            <div class="item-icon cat-${exp.category}">
                <i class="fa-solid ${catInfo.icon}"></i>
            </div>
            <div class="item-details">
                <span class="item-desc">${exp.desc}</span>
                <span class="item-meta">${formatDate(exp.date)} • ${catInfo.name}</span>
            </div>
            <span class="item-amount">-₹${exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            <button class="delete-btn" onclick="handleDeleteExpense(${exp.id})" title="Delete Transaction">
                <i class="fa-regular fa-trash-can"></i>
            </button>
        `;
        expenseList.appendChild(li);
    });
}

// Global hook for inline click handlers
window.handleDeleteExpense = handleDeleteExpense;

function formatDate(dateStr) {
    const options = { month: 'short', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
}

// --- Budget and progress calculations ---
function updateBudgetIndicators() {
    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    summaryTotal.textContent = `₹${totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const remaining = budgetLimit - totalSpent;
    const isDeficit = remaining < 0;
    
    const budgetRemainingParent = budgetRemainingVal.parentElement;
    if (isDeficit) {
        budgetRemainingParent.classList.add("deficit");
        budgetRemainingVal.textContent = `-₹${Math.abs(remaining).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } else {
        budgetRemainingParent.classList.remove("deficit");
        budgetRemainingVal.textContent = `₹${remaining.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    
    // Circular Dial Progress
    // Circumference is 440 (2 * PI * 70)
    const spentPercent = budgetLimit > 0 ? (totalSpent / budgetLimit) : 0;
    const clampedPercent = Math.min(spentPercent, 1);
    
    const offset = 440 - (440 * clampedPercent);
    budgetDialBar.style.strokeDashoffset = offset;
    
    // Change dial color if over budget limit
    if (spentPercent > 1) {
        budgetDialBar.style.stroke = "var(--color-danger)";
        budgetDialBar.style.filter = "drop-shadow(0 0 8px var(--color-danger))";
    } else if (spentPercent > 0.85) {
        budgetDialBar.style.stroke = "var(--color-warning)";
        budgetDialBar.style.filter = "drop-shadow(0 0 8px var(--color-warning))";
    } else {
        budgetDialBar.style.stroke = "var(--color-success)";
        budgetDialBar.style.filter = "drop-shadow(0 0 8px var(--color-success))";
    }
    
    budgetPercentEl.textContent = `${Math.round(spentPercent * 100)}%`;
}

// --- Canvas Donut Chart: Expenses by Category ---
function drawCategoryChart() {
    // Clear canvas
    categoryCtx.clearRect(0, 0, categoryCanvas.width, categoryCanvas.height);
    chartLegend.innerHTML = "";
    
    // 1. Calculate category aggregate totals
    const totals = {};
    let grandTotal = 0;
    
    Object.keys(CATEGORIES).forEach(cat => {
        totals[cat] = 0;
    });
    
    expenses.forEach(exp => {
        if (totals[exp.category] !== undefined) {
            totals[exp.category] += exp.amount;
            grandTotal += exp.amount;
        }
    });
    
    // Handle empty state for chart
    if (grandTotal === 0) {
        // Draw a neutral slate-gray ring
        const centerX = categoryCanvas.width / 2;
        const centerY = categoryCanvas.height / 2;
        const radius = Math.min(centerX, centerY) * 0.8;
        
        categoryCtx.beginPath();
        categoryCtx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        categoryCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        categoryCtx.lineWidth = 25;
        categoryCtx.stroke();
        
        // Label text in the center
        categoryCtx.fillStyle = "var(--text-muted)";
        categoryCtx.font = "600 0.85rem 'Plus Jakarta Sans'";
        categoryCtx.textAlign = "center";
        categoryCtx.textBaseline = "middle";
        categoryCtx.fillText("No Expenses", centerX, centerY);
        
        // Print empty legends
        Object.entries(CATEGORIES).forEach(([key, info]) => {
            const item = document.createElement("div");
            item.className = "legend-item";
            item.innerHTML = `
                <div class="legend-color" style="background: ${info.color}"></div>
                <span>${info.name}</span>
                <span class="legend-value">₹0.00</span>
            `;
            chartLegend.appendChild(item);
        });
        return;
    }
    
    // 2. Draw Donut Segments
    const centerX = categoryCanvas.width / 2;
    const centerY = categoryCanvas.height / 2;
    const radius = Math.min(centerX, centerY) * 0.8;
    const lineWidth = 24;
    
    let startAngle = -Math.PI / 2; // Start from top 12 o'clock
    
    Object.entries(CATEGORIES).forEach(([cat, info]) => {
        const catAmount = totals[cat];
        const percent = catAmount / grandTotal;
        
        // Render legend list item
        const item = document.createElement("div");
        item.className = "legend-item";
        item.innerHTML = `
            <div class="legend-color" style="background: ${info.color}"></div>
            <span>${info.name}</span>
            <span class="legend-value">₹${catAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        `;
        chartLegend.appendChild(item);
        
        if (catAmount > 0) {
            const sliceAngle = percent * Math.PI * 2;
            
            categoryCtx.beginPath();
            categoryCtx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
            categoryCtx.strokeStyle = info.color;
            categoryCtx.lineWidth = lineWidth;
            categoryCtx.lineCap = "round";
            categoryCtx.stroke();
            
            startAngle += sliceAngle;
        }
    });
    
    // Add text center element displaying Grand Total Spent
    categoryCtx.fillStyle = "var(--text-primary)";
    categoryCtx.font = "800 1.2rem 'Outfit'";
    categoryCtx.textAlign = "center";
    categoryCtx.textBaseline = "middle";
    categoryCtx.fillText(`₹${Math.round(grandTotal).toLocaleString('en-IN')}`, centerX, centerY - 6);
    
    categoryCtx.fillStyle = "var(--text-muted)";
    categoryCtx.font = "600 0.7rem 'Plus Jakarta Sans'";
    categoryCtx.fillText("TOTAL SPENT", centerX, centerY + 12);
}

// ==========================================================================
// --- Savings Compound Interest Simulator & Canvas Line Chart ---
// ==========================================================================

function initSimulator() {
    const inputs = [simInitial, simMonthly, simRate, simYears];
    inputs.forEach(input => {
        input.addEventListener("input", () => {
            updateSimulatorLabels();
            runSavingsSimulation();
        });
    });
    updateSimulatorLabels();
}

function updateSimulatorLabels() {
    valSimInitial.textContent = `₹${parseFloat(simInitial.value).toLocaleString('en-IN')}`;
    valSimMonthly.textContent = `₹${parseFloat(simMonthly.value).toLocaleString('en-IN')}`;
    valSimRate.textContent = `${simRate.value}%`;
    valSimYears.textContent = `${simYears.value} ${simYears.value == 1 ? 'Year' : 'Years'}`;
}

function runSavingsSimulation() {
    const P = parseFloat(simInitial.value);      // Starting Balance
    const PMT = parseFloat(simMonthly.value);    // Monthly Contribution
    const annualRate = parseFloat(simRate.value) / 100; // Annual Rate
    const years = parseInt(simYears.value);      // Horizon Years
    
    const monthlyRate = annualRate / 12;
    const months = years * 12;
    
    const yearlyBalances = [P]; // Starts at year 0
    let balance = P;
    let totalDeposited = P;
    
    for (let m = 1; m <= months; m++) {
        balance = balance * (1 + monthlyRate) + PMT;
        totalDeposited += PMT;
        
        // Save balance at the end of each year
        if (m % 12 === 0) {
            yearlyBalances.push(balance);
        }
    }
    
    // Update numeric displays
    simTotalDeposits.textContent = `₹${Math.round(totalDeposited).toLocaleString('en-IN')}`;
    simFutureValue.textContent = `₹${Math.round(balance).toLocaleString('en-IN')}`;
    
    // Plot to savings projection chart
    drawSavingsChart(yearlyBalances);
}

// Helper for Indian Lakhs/Thousands short formatting
function formatCurrencyShort(val) {
    if (val >= 100000) {
        return `₹${(val / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    }
    return `₹${Math.round(val / 1000)}k`;
}

// Draw Savings Canvas Chart
function drawSavingsChart(balances) {
    savingsCtx.clearRect(0, 0, savingsCanvas.width, savingsCanvas.height);
    
    const width = savingsCanvas.width;
    const height = savingsCanvas.height;
    const padding = { top: 20, right: 20, bottom: 30, left: 55 };
    
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    const maxVal = Math.max(...balances) * 1.1; // 10% ceiling buffer
    const minVal = 0;
    
    // 1. Draw Grid Lines (Y axis horizontal guidelines)
    const numGuidelines = 4;
    savingsCtx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    savingsCtx.lineWidth = 1;
    savingsCtx.fillStyle = "var(--text-muted)";
    savingsCtx.font = "500 0.65rem 'Plus Jakarta Sans'";
    savingsCtx.textAlign = "right";
    savingsCtx.textBaseline = "middle";
    
    for (let i = 0; i <= numGuidelines; i++) {
        const val = minVal + (maxVal - minVal) * (i / numGuidelines);
        const y = padding.top + chartHeight - (chartHeight * (i / numGuidelines));
        
        // Draw line
        savingsCtx.beginPath();
        savingsCtx.moveTo(padding.left, y);
        savingsCtx.lineTo(padding.left + chartWidth, y);
        savingsCtx.stroke();
        
        // Label
        savingsCtx.fillText(formatCurrencyShort(val), padding.left - 8, y);
    }
    
    // 2. Draw X Axis Labels (Years)
    const numYears = balances.length - 1;
    savingsCtx.textAlign = "center";
    savingsCtx.textBaseline = "top";
    
    // Choose step so we don't overcrowd years labels
    let step = 1;
    if (numYears > 10) step = 2;
    if (numYears > 20) step = 5;
    
    for (let year = 0; year <= numYears; year += step) {
        const x = padding.left + (chartWidth * (year / numYears));
        const labelY = padding.top + chartHeight + 8;
        savingsCtx.fillText(`Yr ${year}`, x, labelY);
    }
    
    // 3. Map Data Points to Coordinates
    const points = balances.map((val, idx) => {
        return {
            x: padding.left + (chartWidth * (idx / numYears)),
            y: padding.top + chartHeight - (chartHeight * ((val - minVal) / (maxVal - minVal)))
        };
    });
    
    // 4. Fill Area Under Curve
    if (points.length > 0) {
        savingsCtx.beginPath();
        savingsCtx.moveTo(points[0].x, padding.top + chartHeight);
        
        points.forEach(pt => {
            savingsCtx.lineTo(pt.x, pt.y);
        });
        
        savingsCtx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
        savingsCtx.closePath();
        
        // Gradient fill
        const areaGrad = savingsCtx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
        areaGrad.addColorStop(0, "rgba(168, 85, 247, 0.2)");
        areaGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
        
        savingsCtx.fillStyle = areaGrad;
        savingsCtx.fill();
    }
    
    // 5. Draw Trend Line
    if (points.length > 0) {
        savingsCtx.beginPath();
        savingsCtx.moveTo(points[0].x, points[0].y);
        
        // Draw curved line using bezier interpolation for premium look
        for (let i = 0; i < points.length - 1; i++) {
            const xc = (points[i].x + points[i + 1].x) / 2;
            const yc = (points[i].y + points[i + 1].y) / 2;
            savingsCtx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
        }
        // Connect last point
        savingsCtx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
        
        savingsCtx.strokeStyle = "var(--color-purple)";
        savingsCtx.lineWidth = 2.5;
        savingsCtx.stroke();
    }
    
    // 6. Draw dots on years
    points.forEach((pt, idx) => {
        if (idx % step === 0 || idx === points.length - 1) {
            savingsCtx.beginPath();
            savingsCtx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
            savingsCtx.fillStyle = "var(--color-purple)";
            savingsCtx.strokeStyle = "var(--bg-dark)";
            savingsCtx.lineWidth = 1.5;
            savingsCtx.fill();
            savingsCtx.stroke();
        }
    });
}
