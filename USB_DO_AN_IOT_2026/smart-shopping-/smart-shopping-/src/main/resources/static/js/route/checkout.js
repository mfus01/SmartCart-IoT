// ============================================================================
// SMART SHOPPING CART - NUT "DI DEN QUAY THANH TOAN"
// File moi: src/main/resources/static/js/route/checkout.js
// KHONG can sua map.js, route.js hay backend.
// Ve duong den quay thu ngan nhat (tinh theo duong di), KHONG tu y doi toa do X.
// ============================================================================

import {
    getCartPosition,
    getCheckoutPoints,
    getMapLayoutInfo,
    drawRoute
} from "../map/map.js";

const GRID_X = 80;     // Chieu ngang sa ban (cm)
const GRID_Y = 120;    // Chieu dai sa ban (cm)
const CLEARANCE_CM = 2; // Khoang de tranh vat can (cho tinh tu tam dau doc)
const BUTTON_ID = "goToCheckoutButton";
const STATUS_ID = "checkoutRouteStatus";

// Hang doi uu tien nho, dung cho A* tren luoi 1 cm.
class MinHeap {
    constructor() { this.items = []; }
    get size() { return this.items.length; }
    push(node) {
        const a = this.items;
        a.push(node);
        let i = a.length - 1;
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (a[parent].f <= node.f) break;
            a[i] = a[parent];
            i = parent;
        }
        a[i] = node;
    }
    pop() {
        const a = this.items;
        const first = a[0];
        const tail = a.pop();
        if (!a.length) return first;
        let i = 0;
        while (true) {
            let child = i * 2 + 1;
            if (child >= a.length) break;
            if (child + 1 < a.length && a[child + 1].f < a[child].f) child++;
            if (a[child].f >= tail.f) break;
            a[i] = a[child];
            i = child;
        }
        a[i] = tail;
        return first;
    }
}

function validPoint(p) {
    return p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) &&
        Number(p.x) >= 0 && Number(p.x) <= GRID_X &&
        Number(p.y) >= 0 && Number(p.y) <= GRID_Y;
}

function makeWalkable(layout) {
    const blocks = [
        ...(layout.centerShelves || []),
        ...(layout.wallShelves || []),
        ...(layout.checkouts || []),
        ...(layout.deli ? [layout.deli] : []),
        // Hai khu phu co tren ban do V6, chua co trong getMapLayoutInfo().
        { x: 74, y: 51, width: 4, height: 7 },  // EX
        { x: 74, y: 61, width: 4, height: 7 }   // KHO
    ];

    const padded = blocks.map(b => ({
        left: Number(b.x) - CLEARANCE_CM,
        top: Number(b.y) - CLEARANCE_CM,
        right: Number(b.x) + Number(b.width) + CLEARANCE_CM,
        bottom: Number(b.y) + Number(b.height) + CLEARANCE_CM
    })).filter(b => Object.values(b).every(Number.isFinite));

    // Luu san luoi de 3 lan tim duong (Q1, Q2, Q3) khong can tinh lai.
    const allowed = new Uint8Array((GRID_X + 1) * (GRID_Y + 1));
    const offset = (x, y) => y * (GRID_X + 1) + x;
    for (let y = 0; y <= GRID_Y; y++) {
        for (let x = 0; x <= GRID_X; x++) {
            if (x < CLEARANCE_CM || x > GRID_X - CLEARANCE_CM ||
                y < CLEARANCE_CM || y > GRID_Y - CLEARANCE_CM) continue;
            const occupied = padded.some(r =>
                x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
            );
            if (!occupied) allowed[offset(x, y)] = 1;
        }
    }
    return { allowed, offset };
}

function nearestFreeCell(point, grid, maxRadius = 4) {
    const baseX = Math.round(Number(point.x));
    const baseY = Math.round(Number(point.y));
    let best = null;
    let bestDistance = Infinity;
    for (let radius = 0; radius <= maxRadius; radius++) {
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
                const x = baseX + dx;
                const y = baseY + dy;
                if (x < 0 || y < 0 || x > GRID_X || y > GRID_Y) continue;
                if (!grid.allowed[grid.offset(x, y)]) continue;
                const distance = Math.hypot(x - point.x, y - point.y);
                if (distance < bestDistance) {
                    best = { x, y };
                    bestDistance = distance;
                }
            }
        }
        if (best) return best;
    }
    return null;
}

// A* 4 huong, giu nguyen cac goc re de khong cat xuyen ke.
function aStar(start, finish, grid) {
    const stride = GRID_X + 1;
    const count = stride * (GRID_Y + 1);
    const index = (x, y) => y * stride + x;
    const startId = index(start.x, start.y);
    const endId = index(finish.x, finish.y);

    const g = new Float64Array(count);
    g.fill(Infinity);
    const parent = new Int32Array(count);
    parent.fill(-1);
    const closed = new Uint8Array(count);
    const heap = new MinHeap();
    g[startId] = 0;
    heap.push({ id: startId, f: Math.abs(start.x - finish.x) + Math.abs(start.y - finish.y) });
    const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];

    while (heap.size) {
        const item = heap.pop();
        const id = item.id;
        if (closed[id]) continue;
        closed[id] = 1;
        if (id === endId) {
            const result = [];
            for (let p = id; p !== -1; p = parent[p]) {
                result.push({ x: p % stride, y: Math.floor(p / stride) });
            }
            return result.reverse();
        }
        const x = id % stride;
        const y = Math.floor(id / stride);
        for (const [dx, dy] of directions) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx > GRID_X || ny < 0 || ny > GRID_Y) continue;
            const nextId = index(nx, ny);
            if (!grid.allowed[nextId] || closed[nextId]) continue;
            const nextG = g[id] + 1;
            if (nextG >= g[nextId]) continue;
            g[nextId] = nextG;
            parent[nextId] = id;
            const h = Math.abs(nx - finish.x) + Math.abs(ny - finish.y);
            heap.push({ id: nextId, f: nextG + h });
        }
    }
    return null;
}

function simplifyTurns(path) {
    if (path.length <= 2) return path;
    const result = [path[0]];
    for (let i = 1; i < path.length - 1; i++) {
        const prev = path[i - 1];
        const cur = path[i];
        const next = path[i + 1];
        const dx1 = cur.x - prev.x;
        const dy1 = cur.y - prev.y;
        const dx2 = next.x - cur.x;
        const dy2 = next.y - cur.y;
        if (dx1 !== dx2 || dy1 !== dy2) result.push(cur);
    }
    result.push(path[path.length - 1]);
    return result;
}

function routeToNearestCheckout(from) {
    if (!validPoint(from)) throw new Error("Chua co toa do xe hop le.");
    const layout = getMapLayoutInfo();
    const grid = makeWalkable(layout);
    const startCell = nearestFreeCell(from, grid);
    if (!startCell) throw new Error("Vi tri xe nam qua gan vat can. Hay quet lai RFID.");

    const checkouts = getCheckoutPoints();
    if (!Array.isArray(checkouts) || !checkouts.length) {
        throw new Error("Ban do chua co toa do quay thanh toan.");
    }

    let best = null;
    for (const checkout of checkouts) {
        if (!validPoint(checkout)) continue;
        const finishCell = nearestFreeCell(checkout, grid, 2);
        if (!finishCell) continue;
        const fullPath = aStar(startCell, finishCell, grid);
        if (!fullPath) continue;
        // Tim quay gan nhat THEO QUANG DUONG DI DUOC, khong phai duong chim bay.
        const cost = fullPath.length - 1 + Math.hypot(startCell.x - from.x, startCell.y - from.y);
        if (!best || cost < best.cost) {
            const turns = simplifyTurns(fullPath);
            const route = [{ x: Number(from.x), y: Number(from.y) }];
            for (const point of turns) {
                if (route.at(-1).x !== point.x || route.at(-1).y !== point.y) route.push(point);
            }
            if (route.length === 1) route.push({ ...route[0] });
            best = { checkout, route, cost };
        }
    }
    if (!best) throw new Error("Khong tim thay loi di hop le den quay thanh toan.");
    return best;
}

function showMessage(text, error = false) {
    const status = document.getElementById(STATUS_ID);
    if (!status) return;
    status.textContent = text;
    status.style.color = error ? "#b91c1c" : "#14532d";
}

function goToCheckout() {
    const button = document.getElementById(BUTTON_ID);
    if (!button) return;
    button.disabled = true;
    try {
        const from = getCartPosition();
        const selected = routeToNearestCheckout(from);
        // Chi ve lo trinh. KHONG thay doi X; vi tri that do RFID quyet dinh.
        drawRoute(selected.route);
        const checkoutName = selected.checkout.label || selected.checkout.id || "quay thanh toan";
        showMessage(`Da tao duong den ${checkoutName} (khoang ${Math.round(selected.cost)} cm). ` +
                    "Hay day xe theo duong mau tim; dau X van cap nhat bang RFID.");
        console.log("[CHECKOUT]", checkoutName, "Start:", from, "Route:", selected.route);
    } catch (error) {
        console.error("[CHECKOUT]", error);
        showMessage(error.message || "Khong the tao duong den quay thanh toan.", true);
    } finally {
        button.disabled = false;
    }
}

function initCheckoutButton() {
    if (document.getElementById(BUTTON_ID)) return;
    const generateButton = document.getElementById("generateRouteButton");
    if (!generateButton) {
        console.warn("[CHECKOUT] Khong tim thay #generateRouteButton.");
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.id = "checkoutNavigationControls";
    wrapper.style.cssText = "margin-top:9px; width:100%;";

    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.textContent = "💳 Đi đến quầy thanh toán";
    button.style.cssText =
        "display:block;width:100%;min-height:38px;padding:10px 12px;" +
        "border:0;border-radius:7px;background:#0f766e;color:#fff;" +
        "font:600 13px Arial,sans-serif;cursor:pointer;";
    button.addEventListener("click", goToCheckout);

    const status = document.createElement("div");
    status.id = STATUS_ID;
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.style.cssText = "font:12px/1.45 Arial,sans-serif;margin-top:6px;";

    wrapper.append(button, status);
    const simulationControls = document.getElementById("cartSimulationControls");
    const target = simulationControls || generateButton;
    target.insertAdjacentElement("afterend", wrapper);
}

// Chay sau khi main.js va route.js tao cac nut cua gio hang.
if (document.readyState === "complete") {
    initCheckoutButton();
} else {
    window.addEventListener("load", initCheckoutButton, { once: true });
}
