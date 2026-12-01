// ======================================================

// CHAT MODULE - SMART SHOPPING CART

// Ket noi Chatbot, Database, Gio hang va Ban do

// ======================================================

import {

    searchProducts

} from "../api/productApi.js";

import {

    highlightProductOnMap

} from "../map/map.js";

import {

    addToCart

} from "../cart/cart.js";

// ======================================================

// 1. LAY CAC PHAN TU HTML

// ======================================================

const chatInput =

    document.getElementById("chatInput");

const sendButton =

    document.getElementById("sendButton");

const chatMessages =

    document.getElementById("chatMessages");

// Khu vuc thong bao GIO HANG nam co dinh ngay duoi o tim kiem.
// Khong chua trong chatMessages de khong bi cuon troi.
const chatNotice = document.getElementById("chatNotice");

// Moc cuon den KET QUA MOI NHAT, tranh nhay xuong san pham cuoi.
let latestSearchAnchor = null;

function showChatNotice(message, kind = "success") {
    if (!chatNotice) {
        // Du phong neu nguoi dung chua cap nhat index.html.
        addChatMessage(message, "bot");
        return;
    }

    chatNotice.textContent = String(message);
    chatNotice.classList.remove("is-success", "is-error", "is-info");
    chatNotice.classList.add(
        kind === "error" ? "is-error" :
        kind === "info" ? "is-info" : "is-success"
    );
    chatNotice.hidden = false;
}

// Chi cuon chatMessages (KHONG scroll window/document).
function scrollToLatestSearch() {
    if (!chatMessages || !latestSearchAnchor ||
        !chatMessages.contains(latestSearchAnchor)) return;

    const delta = latestSearchAnchor.getBoundingClientRect().top -
        chatMessages.getBoundingClientRect().top;
    chatMessages.scrollTop += delta - 5;
}

// ======================================================

// 2. HIEN THI TIN NHAN

// ======================================================

function addChatMessage(message, type) {

    const messageElement =

        document.createElement("div");

    messageElement.classList.add("chat-message");

    messageElement.textContent = message;

    messageElement.style.cssText = `

        padding: 12px;

        border-radius: 8px;

        margin-bottom: 10px;

        line-height: 1.6;

        white-space: pre-wrap;

        overflow-wrap: anywhere;

    `;

    if (type === "user") {

        messageElement.style.background =

            "#1565c0";

        messageElement.style.color =

            "#ffffff";

    } else {

        messageElement.style.background =

            "#e3f2fd";

        messageElement.style.color =

            "#222222";

    }

    chatMessages.appendChild(messageElement);

    scrollChatToBottom();

    return messageElement;

}

// ======================================================

// 3. TU DONG CUON CHAT XUONG DUOI

// ======================================================

function scrollChatToBottom() {

    chatMessages.scrollTop =

        chatMessages.scrollHeight;

}

// ======================================================

// 4. XOA KET QUA TIM KIEM CU

// ======================================================

function clearPreviousSearchResults() {

    const oldResults =

        chatMessages.querySelectorAll(

            ".product-result"

        );

    oldResults.forEach(

        result => result.remove()

    );

}

// ======================================================

// 5. DINH DANG GIA TIEN

// ======================================================

function formatPrice(price) {

    const value = Number(price);

    if (!Number.isFinite(value)) {

        return "Chưa cập nhật";

    }

    return value.toLocaleString("vi-VN")

        + " VND";

}

// ======================================================

// 6. TAO NUT CHUC NANG

// ======================================================

function createProductButton(

    text,

    backgroundColor

) {

    const button =

        document.createElement("button");

    button.type = "button";

    button.textContent = text;

    button.style.cssText = `

        padding: 9px 12px;

        border: none;

        border-radius: 6px;

        background: ${backgroundColor};

        color: white;

        cursor: pointer;

        font-size: 13px;

        font-weight: bold;

    `;

    return button;

}

// ======================================================

// 7. HIEN THI THE SAN PHAM

// ======================================================

function addProductResultMessage(product) {

    if (!product || !product.name) {

        return;

    }

    // ==============================================

    // KHUNG SAN PHAM

    // ==============================================

    const container =

        document.createElement("div");

    container.classList.add("product-result");

    container.style.cssText = `

        background: #ffffff;

        border: 1px solid #c5d9ee;

        border-radius: 10px;

        padding: 12px;

        margin-bottom: 12px;

        box-shadow: 0 2px 5px rgba(0,0,0,0.07);

    `;

    // ==============================================

    // TEN SAN PHAM

    // ==============================================

    const nameElement =

        document.createElement("div");

    nameElement.textContent =

        "🛒 " + product.name;

    nameElement.style.cssText = `

        font-size: 15px;

        font-weight: bold;

        color: #1565c0;

        margin-bottom: 8px;

        overflow-wrap: anywhere;

    `;

    // ==============================================

    // GIA SAN PHAM

    // ==============================================

    const priceElement =

        document.createElement("div");

    priceElement.textContent =

        "💰 Giá: " + formatPrice(product.price);

    priceElement.style.marginBottom = "5px";

    // ==============================================

    // VI TRI KE HANG

    // ==============================================

    const shelfElement =

        document.createElement("div");

    shelfElement.textContent =

        "📍 Vị trí: Kệ "

        + (product.shelfId ?? "Chưa xác định");

    shelfElement.style.marginBottom = "5px";

    // ==============================================

    // MA SAN PHAM

    // ==============================================

    const idElement =

        document.createElement("div");

    idElement.textContent =

        "🏷️ Mã sản phẩm: "

        + (product.id ?? "Chưa có");

    idElement.style.marginBottom = "10px";

    // ==============================================

    // KHU VUC CHUA NUT

    // ==============================================

    const buttonContainer =

        document.createElement("div");

    buttonContainer.style.cssText = `

        display: flex;

        flex-wrap: wrap;

        gap: 8px;

        margin-top: 10px;

    `;

    // ==============================================

    // NUT THEM VAO GIO

    // ==============================================

    const addButton = createProductButton(

        "🛒 Thêm vào giỏ",

        "#2e7d32"

    );

    addButton.addEventListener(

        "click",

        function () {

            try {

                const price = Number(product.price);

                if (

                    product.id == null ||

                    !Number.isFinite(price) ||

                    price < 0

                ) {

                    showChatNotice(
                        "⚠️ Sản phẩm thiếu mã hoặc giá hợp lệ.",
                        "error"
                    );

                    return;

                }

                // Them san pham vao gio hang

                addToCart({

                    ...product,

                    price: price

                });

                // Danh dau san pham tren ban do

                highlightProductOnMap(null);

                // Thong bao

                showChatNotice(
                    "✅ Đã thêm " + product.name + " vào giỏ hàng.",
                    "success"
                );

                console.log(

                    "[CHAT] Da them vao gio:",

                    product

                );

            } catch (error) {

                console.error(

                    "Loi them vao gio hang:",

                    error

                );

                showChatNotice(
                    "⚠️ Không thể thêm sản phẩm vào giỏ.",
                    "error"
                );

            }

        }

    );

    // ==============================================

    // NUT XEM TREN BAN DO

    // ==============================================

    const mapButton = createProductButton(

        "📍 Xem trên bản đồ",

        "#1565c0"

    );

    mapButton.addEventListener(

        "click",

        function () {

            highlightProductOnMap(product);

            showChatNotice(
                "📍 Đã đánh dấu " + product.name + " tại kệ " +
                product.shelfId + " trên bản đồ.",
                "info"
            );

        }

    );

    // ==============================================

    // GAN CAC THANH PHAN

    // ==============================================

    buttonContainer.appendChild(addButton);

    buttonContainer.appendChild(mapButton);

    container.appendChild(nameElement);

    container.appendChild(priceElement);

    container.appendChild(shelfElement);

    container.appendChild(idElement);

    container.appendChild(buttonContainer);

    chatMessages.appendChild(container);

    // Khong tu keo xuong san pham cuoi: nguoi dung doc tu dau danh sach.
}

// ======================================================

// 8. GOI API CHATBOT BACKEND

// ======================================================

async function askGemini(message) {

    const response = await fetch(

        "/api/chat/gemini",

        {

            method: "POST",

            headers: {

                "Content-Type": "application/json"

            },

            body: JSON.stringify({

                message: message

            })

        }

    );

    let result;

    try {

        result = await response.json();

    } catch (error) {

        throw new Error(

            "Backend trả về dữ liệu không hợp lệ."

        );

    }

    if (!response.ok || !result.success) {

        throw new Error(

            result.message ||

            "Không thể xử lý yêu cầu."

        );

    }

    return result;

}

// ======================================================

// 9. HIEN THI KET QUA GOI Y MON AN

// ======================================================

// ======================================================

// SMART SHOPPING CART V7

// HIEN THI GOI Y MON AN THONG MINH

// ======================================================

// ======================================================

// 9. HIEN THI GOI Y MON AN - SMART CART V7

// ======================================================

function displayRecipeResult(result, loadingMessage) {

    loadingMessage.textContent =

        result.reply || "🍲 Gợi ý món ăn";

    const ingredients =

        Array.isArray(result.ingredients)

            ? result.ingredients

            : [];

    if (ingredients.length === 0) {

        addChatMessage(

            "Chưa có danh sách nguyên liệu phù hợp.",

            "bot"

        );

        return;

    }

    let displayedProducts = 0;

    ingredients.forEach((ingredient, index) => {

        const name =

            ingredient.name || "Nguyên liệu";

        const quantity =

            ingredient.quantity || "Chưa xác định";

        const products =

            Array.isArray(ingredient.products)

                ? ingredient.products

                : [];

        // Hien thi nguyen lieu

        addChatMessage(

            `${index + 1}. ${name} — ${quantity}`,

            "bot"

        );

        // Neu khong tim thay san pham

        if (!ingredient.found || products.length === 0) {

            addChatMessage(

                "⚠️ Chưa tìm thấy sản phẩm tương ứng trong siêu thị.",

                "bot"

            );

            return;

        }

        // Hien thi san pham

        products.slice(0, 3).forEach(product => {

            if (!product || !product.name) {

                return;

            }

            addProductResultMessage(product);

            displayedProducts++;

        });

    });

    if (displayedProducts > 0) {

        addChatMessage(

            "🛒 Bạn có thể chọn sản phẩm và nhấn Thêm vào giỏ.",

            "bot"

        );

    } else {

        addChatMessage(

            "Chưa tìm thấy sản phẩm phù hợp trong database.",

            "bot"

        );

    }

    scrollToLatestSearch();

}

// ======================================================

// 10. HIEN THI KET QUA TIM KIEM TU DATABASE

// ======================================================

// ======================================================

// 10. HIEN THI KET QUA TIM KIEM TU DATABASE

// ======================================================

function displayDatabaseProducts(

    products,

    loadingMessage

) {

    if (

        !Array.isArray(products) ||

        products.length === 0

    ) {

        return;

    }

    loadingMessage.textContent =

        "✅ Đã tìm thấy "

        + products.length

        + " sản phẩm phù hợp trong siêu thị:";

    // Tao tung the san pham

    products.forEach(product => {

        addProductResultMessage(product);

    });

    scrollToLatestSearch();

}

// ======================================================

// 11. XU LY KET QUA CHATBOT

// ======================================================

async function handleGeminiAdvice(message) {

    const loadingMessage = addChatMessage(

        "⏳ Đang xử lý yêu cầu...",

        "bot"

    );

    try {

        const result = await askGemini(message);

        // ==========================================

        // TRUONG HOP 1: GOI Y MON AN

        // ==========================================

        if (result.type === "recipe") {

            displayRecipeResult(

                result,

                loadingMessage

            );

            return;

        }

        // ==========================================

        // TRUONG HOP 2: TIM THAY SAN PHAM DATABASE

        // ==========================================

        if (

            Array.isArray(result.products) &&

            result.products.length > 0

        ) {

            displayDatabaseProducts(

                result.products,

                loadingMessage

            );

            return;

        }

        // ==========================================

        // TRUONG HOP 3: CHAT THONG THUONG

        // ==========================================

        loadingMessage.textContent =

            result.reply ||

            "Chưa có câu trả lời.";

    } catch (error) {

        console.error(

            "[CHAT ERROR]",

            error

        );

        loadingMessage.textContent =

            "⚠️ " + error.message;

    }

    scrollToLatestSearch();

}

// ======================================================

// 12. TIM SAN PHAM

// ======================================================

async function handleSearchProduct(keyword) {

    clearPreviousSearchResults();

    try {

        // Tim truc tiep qua Product API

        const result =

            await searchProducts(keyword);

        const products =

            result &&

            result.success &&

            Array.isArray(result.data)

                ? result.data

                : [];

        if (products.length > 0) {

            const message = addChatMessage(

                "",

                "bot"

            );

            displayDatabaseProducts(

                products,

                message

            );

            return;

        }

    } catch (error) {

        console.warn(

            "Product API khong tim thay:",

            error

        );

    }

    // Neu khong tim thay bang Product API

    // thi gui yeu cau den GeminiController

    // Backend se tu tim database hoac goi AI

    await handleGeminiAdvice(keyword);

}

// ======================================================

// 13. GUI TIN NHAN

// ======================================================

async function handleSendMessage() {

    if (

        !chatInput ||

        !sendButton ||

        !chatMessages

    ) {

        console.error(

            "Khong tim thay giao dien chatbot."

        );

        return;

    }

    const keyword = chatInput.value.trim();

    if (

        keyword === "" ||

        sendButton.disabled

    ) {

        return;

    }

    // Hien thi cau hoi va danh dau diem bat dau ket qua moi nhat.
    latestSearchAnchor = addChatMessage(keyword, "user");

    // Xoa o nhap

    chatInput.value = "";

    // Khoa nut khi dang xu ly

    sendButton.disabled = true;

    const originalButtonText =

        sendButton.textContent;

    sendButton.textContent =

        "Đang xử lý...";

    try {

        await handleSearchProduct(keyword);

    } catch (error) {

        console.error(

            "Loi gui tin nhan:",

            error

        );

        addChatMessage(

            "Không thể xử lý yêu cầu.",

            "bot"

        );

    } finally {

        sendButton.disabled = false;

        sendButton.textContent =

            originalButtonText;

        chatInput.focus();

    }

}

// ======================================================

// 14. XU LY PHIM ENTER

// ======================================================

function handleInputKeydown(event) {

    if (

        event.key === "Enter" &&

        !event.isComposing

    ) {

        event.preventDefault();

        handleSendMessage();

    }

}

// ======================================================

// 15. KHOI DONG CHATBOT

// ======================================================

export function initChat() {

    if (

        !chatInput ||

        !sendButton ||

        !chatMessages

    ) {

        console.error(

            "Khong the khoi dong chatbot."

        );

        return;

    }

    sendButton.removeEventListener(

        "click",

        handleSendMessage

    );

    chatInput.removeEventListener(

        "keydown",

        handleInputKeydown

    );

    sendButton.addEventListener(

        "click",

        handleSendMessage

    );

    chatInput.addEventListener(

        "keydown",

        handleInputKeydown

    );

    console.log(

        "[CHAT] Chatbot da san sang."

    );

}

// ======================================================

// END CHAT MODULE

// ======================================================
