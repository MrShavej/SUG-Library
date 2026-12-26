
// SUG Library Assistant Chatbot

(function () {

    const client = window.supabaseClient;

    if (!client) {
        console.error("SUG Supabase client not found.");
        return;
    }

    // Prevent duplicate chatbot
    if (document.getElementById("sugChatbotToggle")) return;

    // Create Chatbot Button
    const toggle = document.createElement("button");
    toggle.id = "sugChatbotToggle";
    toggle.innerHTML = '<i class="fa-solid fa-robot"></i>';
    toggle.setAttribute("aria-label", "Open Library Assistant");

    // Create Chatbot Window
    const chatbot = document.createElement("div");
    chatbot.id = "sugChatbotWindow";

    chatbot.innerHTML = `
        <div class="sug-chat-header">
            <div class="sug-chat-title">
                <div class="sug-chat-icon">
                    <i class="fa-solid fa-robot"></i>
                </div>
                <div>
                    <h3>SUG Library Assistant</h3>
                    <p>Online • Ready to help</p>
                </div>
            </div>

            <button class="sug-chat-close" id="sugChatClose">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>

        <div class="sug-chat-messages" id="sugChatMessages"></div>

        <div class="sug-chat-quick">
            <button data-message="Show available books">Available Books</button>
            <button data-message="Recommend some books">Recommendations</button>
            <button data-message="Show my books">My Books</button>
            <button data-message="How can I request a book?">Help</button>
        </div>

        <div class="sug-chat-input-area">
            <input
                type="text"
                id="sugChatInput"
                placeholder="Ask me anything..."
                autocomplete="off"
            >
            <button id="sugChatSend">
                <i class="fa-solid fa-paper-plane"></i>
            </button>
        </div>
    `;

    document.body.appendChild(toggle);
    document.body.appendChild(chatbot);

    const messages = document.getElementById("sugChatMessages");
    const input = document.getElementById("sugChatInput");
    const sendBtn = document.getElementById("sugChatSend");

    // Open and Close Chatbot
    toggle.addEventListener("click", () => {
        chatbot.classList.toggle("active");

        if (chatbot.classList.contains("active")) {
            input.focus();
        }
    });

    document.getElementById("sugChatClose")
        .addEventListener("click", () => {
            chatbot.classList.remove("active");
        });

    // Escape HTML
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // Add Message
    function addMessage(content, type = "bot", isHTML = false) {
        const message = document.createElement("div");

        message.className = type === "user"
            ? "sug-message sug-user-message"
            : "sug-message sug-bot-message";

        if (isHTML) {
            message.innerHTML = content;
        } else {
            message.textContent = content;
        }

        messages.appendChild(message);
        messages.scrollTop = messages.scrollHeight;
    }

    function botReply(text) {
        addMessage(text, "bot");
    }

    // Root Path
    function getRootPath() {
        return window.location.pathname.includes("/student/") ||
               window.location.pathname.includes("/admin/")
            ? "../"
            : "";
    }

    // Welcome Message
    addMessage(
        "Hello! 👋 Welcome to SUG Library.<br><br>" +
        "I can help you find books, check availability, " +
        "view your issued books and understand library rules.<br><br>" +
        "How can I help you today?",
        "bot",
        true
    );

    // Get Current User - FIXED AUTH SESSION
    async function getCurrentUser() {
        try {
            const { data, error } = await client.auth.getSession();

            if (error) {
                console.error("Session Error:", error);
                return null;
            }

            return data.session ? data.session.user : null;

        } catch (error) {
            console.error("Auth Error:", error);
            return null;
        }
    }

    // Search Books
    async function searchBooks(term) {
        const safeTerm = term
            .replace(/[,%()]/g, " ")
            .trim();

        let query = client
            .from("books")
            .select("id,title,author,available_copies,total_copies,categories(name)")
            .order("title")
            .limit(6);

        if (safeTerm) {
            query = query.or(
                `title.ilike.%${safeTerm}%,author.ilike.%${safeTerm}%`
            );
        }

        const { data, error } = await query;

        if (error) throw error;

        return data || [];
    }

    // Display Books
    function displayBooks(books, heading) {
        if (!books.length) {
            botReply("Sorry! I couldn't find any matching books. Try another title or author.");
            return;
        }

        const root = getRootPath();

        let html = `<strong>${escapeHTML(heading)}</strong><br><br>`;

        books.forEach(book => {
            const available = Number(book.available_copies) > 0;

            html += `
                📘 <strong>${escapeHTML(book.title)}</strong><br>
                Author: ${escapeHTML(book.author)}<br>
                Category: ${escapeHTML(book.categories?.name || "General")}<br>
                Available: ${book.available_copies} / ${book.total_copies}<br>
                Status: ${available ? "✅ Available" : "❌ Not Available"}<br>
                <a href="${root}book-details.html?id=${encodeURIComponent(book.id)}">
                    View Details
                </a>
                <br><br>
            `;
        });

        addMessage(html, "bot", true);
    }

    // Available Books
    async function showAvailableBooks() {
        const { data, error } = await client
            .from("books")
            .select("id,title,author,available_copies,total_copies,categories(name)")
            .gt("available_copies", 0)
            .order("title")
            .limit(6);

        if (error) throw error;

        displayBooks(data || [], "Available Books 📚");
    }

    // Recommendations
    async function recommendBooks() {
        const { data, error } = await client
            .from("books")
            .select("id,title,author,available_copies,total_copies,categories(name)")
            .gt("available_copies", 0)
            .order("created_at", { ascending: false })
            .limit(5);

        if (error) throw error;

        displayBooks(data || [], "Recommended Books ⭐");
    }

    // My Books
    async function showMyBooks() {
        const user = await getCurrentUser();

        if (!user) {
            botReply("Please login first to see your personal book records.");
            return;
        }

        const { data, error } = await client
            .from("issues")
            .select("status,issue_date,due_date,return_date,books(title,author)")
            .eq("student_id", user.id)
            .order("created_at", { ascending: false })
            .limit(10);

        if (error) throw error;

        if (!data || data.length === 0) {
            botReply("You don't have any book requests or issue records yet.");
            return;
        }

        let html = "<strong>Your Library Records 📚</strong><br><br>";

        data.forEach(item => {
            html += `
                <strong>${escapeHTML(item.books?.title || "Book")}</strong><br>
                Status: ${escapeHTML(item.status)}<br>
                Issue Date: ${escapeHTML(item.issue_date || "-")}<br>
                Due Date: ${escapeHTML(item.due_date || "-")}<br>
                Return Date: ${escapeHTML(item.return_date || "-")}<br><br>
            `;
        });

        addMessage(html, "bot", true);
    }

    // My Fines
    async function showMyFines() {
        const user = await getCurrentUser();

        if (!user) {
            botReply("Please login to check your personal fine details.");
            return;
        }

        const { data, error } = await client
            .from("fines")
            .select("amount,status,created_at,issues!inner(student_id,books(title))")
            .eq("issues.student_id", user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {
            botReply("Great! No fine records were found on your account.");
            return;
        }

        let totalUnpaid = 0;

        let html = "<strong>Your Fine Details 💰</strong><br><br>";

        data.forEach(fine => {
            if (fine.status === "unpaid") {
                totalUnpaid += Number(fine.amount);
            }

            html += `
                Book: ${escapeHTML(fine.issues?.books?.title || "Book")}<br>
                Amount: ₹${Number(fine.amount).toFixed(2)}<br>
                Status: ${escapeHTML(fine.status)}<br><br>
            `;
        });

        html += `<strong>Total Unpaid Fine: ₹${totalUnpaid.toFixed(2)}</strong>`;

        addMessage(html, "bot", true);
    }

    // Help and FAQ
    function showHelp() {
        const html = `
            <strong>📚 Library Help</strong><br><br>

            1. Search Books: Open Explore Books and search by title or author.<br><br>

            2. Request Book: Open a book's details and click Request Book. Login is required.<br><br>

            3. Approval: Your request will remain pending until Admin reviews it.<br><br>

            4. Issue Period: The current issue period is 14 days.<br><br>

            5. Return Book: Return your issued book to the library administrator.<br><br>

            6. Fine: Ask the administrator about any outstanding fine.
        `;

        addMessage(html, "bot", true);
    }

    // Process User Message
    async function processMessage(message) {
        const text = message.toLowerCase().trim();

        if (!text) return;

        addMessage(message, "user");

        sendBtn.disabled = true;

        try {

            // Greetings
            if (/^(hi|hello|hey|namaste|hii)\b/.test(text)) {
                botReply("Hello! 👋 How can I help you with SUG Library?");
            }

            // My Books
            else if (
                text.includes("my books") ||
                text.includes("my issue") ||
                text.includes("my request") ||
                text.includes("issued books") ||
                text.includes("meri book")
            ) {
                await showMyBooks();
            }

            // My Fines
            else if (
                text.includes("fine") ||
                text.includes("penalty")
            ) {
                await showMyFines();
            }

            // Recommendations
            else if (
                text.includes("recommend") ||
                text.includes("suggest") ||
                text.includes("best book")
            ) {
                await recommendBooks();
            }

            // Available Books
            else if (
                text.includes("available books") ||
                text.includes("show books") ||
                text.includes("all books") ||
                text.includes("book list")
            ) {
                await showAvailableBooks();
            }

            // Help
            else if (
                text.includes("request") ||
                text.includes("borrow") ||
                text.includes("issue book") ||
                text.includes("return") ||
                text.includes("due date") ||
                text.includes("help") ||
                text.includes("how to")
            ) {
                showHelp();
            }

            // Book Search
            else {
                const searchTerm = text
                    .replace(/\b(please|find|search|book|books|about|show|me|for|the|author|written|by|do you have)\b/gi, "")
                    .trim();

                if (searchTerm.length < 2) {
                    botReply(
                        "You can ask me about books, availability, recommendations, your issued books or fines."
                    );
                } else {
                    const books = await searchBooks(searchTerm);

                    displayBooks(books, "Search Results 🔎");
                }
            }

        } catch (error) {
            console.error("Chatbot Error:", error);

            botReply(
                "Sorry! Something went wrong. Please try again. (" +
                (error.message || "Unknown error") +
                ")"
            );

        } finally {
            sendBtn.disabled = false;
            input.focus();
        }
    }

    // Send Button
    sendBtn.addEventListener("click", () => {
        const message = input.value.trim();

        if (!message) return;

        input.value = "";

        processMessage(message);
    });

    // Enter Key
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            sendBtn.click();
        }
    });

    // Quick Buttons
    document.querySelectorAll(".sug-chat-quick button")
        .forEach(button => {
            button.addEventListener("click", () => {
                processMessage(button.dataset.message);
            });
        });

})();
