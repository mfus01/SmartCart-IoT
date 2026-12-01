// ======================================================
// SMART SHOPPING CART
// MAIN MODULE
// RFID + WIFI - NO AS5600
// ======================================================


// ======================================================
// 1. IMPORT MODULE
// ======================================================

import {
    getAllProducts
} from "./api/productApi.js";

import {
    drawSupermarketMap
} from "./map/map.js";

import {
    initChat
} from "./chat/chat.js";

import {
    renderCart
} from "./cart/cart.js";

import {
    initRoute
} from "./route/route.js";

import "./route/checkout.js";


// ======================================================
// 2. CAU HINH ESP32
// ======================================================

// IP cua ESP32, khong phai IP Backend
const ESP32_URL = "http://192.168.1.55/status";

const ESP32_UPDATE_INTERVAL = 3000;

const ESP32_TIMEOUT = 2500;


// ======================================================
// 3. LOAD DANH SACH SAN PHAM
// ======================================================

async function loadProducts() {

    try {

        console.log(
            "[PRODUCT] Dang tai danh sach san pham..."
        );

        const result = await getAllProducts();

        if (!result.success) {

            console.error(
                "[PRODUCT] Khong the lay san pham:",
                result.message
            );

            return;
        }

        console.log(
            "[PRODUCT] Danh sach san pham:",
            result.data
        );

        if (Array.isArray(result.data)) {

            console.log(
                "[PRODUCT] Tong so san pham:",
                result.data.length
            );
        }

    } catch (error) {

        console.error(
            "[PRODUCT] Loi ket noi Backend:",
            error
        );

    }

}


// ======================================================
// 4. TAO BANG TRANG THAI ESP32
// ======================================================

const esp32Panel = document.createElement("div");

esp32Panel.id = "esp32Panel";

esp32Panel.style.cssText = `

    position: fixed;

    top: 110px;

    right: 25px;

    background: #ffffff;

    color: #263238;

    padding: 10px 15px;

    border-radius: 8px;

    box-shadow: 0 2px 8px rgba(0,0,0,0.2);

    z-index: 9999;

    font-family: Arial, sans-serif;

    font-size: 14px;

    font-weight: bold;

    white-space: nowrap;

    max-width: calc(100vw - 50px);

    box-sizing: border-box;

`;

esp32Panel.textContent =
    "🛒 ESP32: Đang kết nối...";


// ======================================================
// 5. HIEN THI TRANG THAI
// ======================================================

function initESP32Panel() {

    if (!document.getElementById("esp32Panel")) {

        document.body.appendChild(esp32Panel);

    }

    console.log(
        "[ESP32] Da khoi tao bang trang thai."
    );

}


function setESP32Status(message, color) {

    esp32Panel.textContent = message;

    esp32Panel.style.borderLeft =
        "4px solid " + color;

}


// ======================================================
// 6. KIEM TRA KET NOI ESP32
// ======================================================

let esp32Updating = false;

let lastESP32State = null;


async function updateESP32() {

    if (esp32Updating) {

        return;

    }

    esp32Updating = true;

    const controller = new AbortController();

    const timeoutId = setTimeout(
        () => controller.abort(),
        ESP32_TIMEOUT
    );

    try {

        // ----------------------------------------------
        // GUI REQUEST DEN ESP32
        // ----------------------------------------------

        const response = await fetch(

            ESP32_URL,

            {
                method: "GET",

                cache: "no-store",

                signal: controller.signal
            }

        );


        if (!response.ok) {

            throw new Error(
                "ESP32 HTTP " + response.status
            );

        }


        const data = await response.json();


        // ----------------------------------------------
        // KIEM TRA WIFI
        // ----------------------------------------------

        if (data.wifiConnected !== true) {

            throw new Error(
                "ESP32 chua ket noi Wi-Fi."
            );

        }


        // ----------------------------------------------
        // KIEM TRA DAU DOC RFID
        // ----------------------------------------------

        const rfidReaderOk =
            data.rfidReaderOk === true;


        // ----------------------------------------------
        // LUU TRANG THAI ESP32
        // ----------------------------------------------

        window.esp32Data = {

            connected: true,

            wifiConnected: true,

            rfidReaderOk: rfidReaderOk,

            device: data.device || "ESP32",

            lastRFIDUID:
                data.lastRFIDUID || "",

            totalRFIDScans:
                data.totalRFIDScans || 0,

            queuedScans:
                data.queuedScans || 0,

            postedOKCount:
                data.postedOKCount || 0,

            lastBackendHttpCode:
                data.lastBackendHttpCode || 0,

            timestamp: Date.now()

        };


        // ----------------------------------------------
        // HIEN THI TRANG THAI
        // ----------------------------------------------

        if (rfidReaderOk) {

            setESP32Status(

                "🟢 ESP32: Đã kết nối | RFID: Sẵn sàng",

                "#16a34a"

            );

            if (lastESP32State !== "READY") {

                console.log(
                    "[ESP32] Ket noi thanh cong."
                );

                console.log(
                    "[RFID] RC522 san sang."
                );

            }

            lastESP32State = "READY";

        } else {

            setESP32Status(

                "🟠 ESP32: Đã kết nối | RFID: Lỗi đầu đọc",

                "#f59e0b"

            );

            if (lastESP32State !== "RFID_ERROR") {

                console.warn(
                    "[ESP32] Wi-Fi OK nhung RC522 khong hoat dong."
                );

            }

            lastESP32State = "RFID_ERROR";

        }


    } catch (error) {

        // ----------------------------------------------
        // MAT KET NOI
        // ----------------------------------------------

        setESP32Status(

            "🔴 ESP32: Mất kết nối",

            "#dc2626"

        );


        window.esp32Data = {

            connected: false,

            wifiConnected: false,

            rfidReaderOk: false,

            lastRFIDUID: "",

            timestamp: Date.now()

        };


        // Chi ghi log khi trang thai thay doi
        // Tranh spam Console

        if (lastESP32State !== "DISCONNECTED") {

            console.warn(
                "[ESP32] Loi ket noi:",
                error.message
            );

        }

        lastESP32State = "DISCONNECTED";


    } finally {

        clearTimeout(timeoutId);

        esp32Updating = false;

    }

}


// ======================================================
// 7. KHOI DONG KET NOI ESP32
// ======================================================

function initESP32() {

    console.log(
        "[ESP32] Bat dau ket noi..."
    );

    initESP32Panel();

    updateESP32();

    setInterval(

        updateESP32,

        ESP32_UPDATE_INTERVAL

    );

}


// ======================================================
// 8. KHOI DONG BAN DO SIEU THI
// ======================================================

function initSupermarketMap() {

    console.log(
        "[MAP] Dang khoi tao ban do..."
    );

    drawSupermarketMap();

    console.log(
        "[MAP] Ban do da san sang."
    );

}


// ======================================================
// 9. KHOI DONG GIO HANG
// ======================================================

function initShoppingCart() {

    console.log(
        "[CART] Dang khoi tao gio hang..."
    );

    renderCart();

    console.log(
        "[CART] Gio hang da san sang."
    );

}


// ======================================================
// 10. KHOI DONG CHATBOT
// ======================================================

function initChatbot() {

    console.log(
        "[CHAT] Dang khoi tao chatbot..."
    );

    initChat();

    console.log(
        "[CHAT] Chatbot da san sang."
    );

}


// ======================================================
// 11. KHOI DONG HE THONG TIM DUONG
// ======================================================

function initRouteSystem() {

    console.log(
        "[ROUTE] Dang khoi tao he thong tim duong..."
    );

    initRoute();

    console.log(
        "[ROUTE] He thong tim duong da san sang."
    );

}


// ======================================================
// 12. KHOI DONG TOAN BO WEBSITE
// ======================================================

async function initApp() {

    console.log(
        "========================================"
    );

    console.log(
        "SMART SHOPPING CART"
    );

    console.log(
        "Khoi dong he thong..."
    );

    console.log(
        "========================================"
    );


    // 1. Ban do

    initSupermarketMap();


    // 2. Gio hang

    initShoppingCart();


    // 3. Chatbot

    initChatbot();


    // 4. Tim duong

    initRouteSystem();


    // 5. ESP32 + RFID

    initESP32();


    // 6. San pham

    await loadProducts();


    console.log(
        "========================================"
    );

    console.log(
        "SMART SHOPPING CART DA SAN SANG!"
    );

    console.log(
        "========================================"
    );

}


// ======================================================
// 13. CHAY UNG DUNG
// ======================================================

initApp().catch(error => {

    console.error(
        "[MAIN] Loi khoi dong he thong:",
        error
    );

});


// ======================================================
// END MAIN MODULE
// RFID ONLY - NO AS5600 - NO ANGLE
// ======================================================