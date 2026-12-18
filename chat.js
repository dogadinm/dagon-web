const API = location.port === "5173" ? "http://localhost:8000" : "";
const chat = document.getElementById("chat");
const input = document.getElementById("input");
const send = document.getElementById("send");
const modelSelect = document.getElementById("model-select");
const streamToggle = document.getElementById("stream");
const history = [];

async function loadModels() {
    const res = await fetch(`${API}/api/models`);
    const data = await res.json();
    if (!res.ok) throw new Error("Cannot list models");
    modelSelect.replaceChildren(...data.models.map(m => {
        const option = new Option(m.name + (m.available ? "" : " (unavailable)"), m.id);
        option.disabled = !m.available;
        return option;
    }));
    const first = data.models.find(m => m.available);
    if (!first) throw new Error("No model server available. Check the provider and reload.");
    modelSelect.value = first.id;
    send.disabled = false;
}

async function errorText(res) {
    try { return (await res.json()).detail; } catch { return `HTTP ${res.status}`; }
}

function addMessage(role, content) {
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    div.textContent = content;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    return div;
}

async function sendMessage() {
    const text = input.value.trim();
    if (send.disabled || !text) return;

    input.value = "";
    send.disabled = true;
    modelSelect.disabled = true;
    history.push({ role: "user", content: text });
    addMessage("user", text);

    const assistantDiv = addMessage("assistant", "...");
    const useStream = streamToggle.checked;

    const body = {
        model: modelSelect.value,
        messages: history,
        stream: useStream,
    };

    try {
        const res = await fetch(`${API}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            assistantDiv.textContent = `⚠ ${await errorText(res)}`;
            history.pop();
        } else if (useStream) {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let full = "";
            let failed = false;

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop();  // the last line may be incomplete
                for (const line of lines) {
                    if (!line.startsWith("data: ")) continue;
                    const event = JSON.parse(line.slice(6));
                    if (event.type === "text") {
                        full += event.text;
                        assistantDiv.textContent = full;
                        chat.scrollTop = chat.scrollHeight;
                    } else if (event.type === "error") {
                        assistantDiv.textContent = `${full}\n⚠ ${event.text}`;
                        failed = true;
                    } else if (event.type === "usage") {
                        console.log("usage", event.usage);
                    }
                }
            }
            if (failed) history.pop();
            else history.push({ role: "assistant", content: full });

        } else {
            const data = await res.json();
            assistantDiv.textContent = data.content;
            history.push({ role: "assistant", content: data.content });
        }
    } catch (error) {
        history.pop();
        assistantDiv.textContent = "⚠ " + error.message;
    } finally {
        modelSelect.disabled = false;
        send.disabled = false;
        input.focus();
    }
}

send.addEventListener("click", sendMessage);
input.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

loadModels().catch(error => {
    modelSelect.replaceChildren(new Option("Unavailable"));
    addMessage("assistant", error.message);
});
