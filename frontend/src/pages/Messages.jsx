import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Send, MessageCircle, UserRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function Messages() {
  const user = getStoredUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contacts, setContacts] = useState([]);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const selectedId = searchParams.get("with") || "";
  const selectedContact = contacts.find((contact) => contact._id === selectedId);

  const filteredContacts = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return contacts;

    return contacts.filter((contact) =>
      [contact.name, contact.email, contact.role]
        .some((field) => String(field || "").toLowerCase().includes(value)),
    );
  }, [contacts, search]);

  const loadContacts = useCallback(async () => {
    try {
      const response = await api.get("/messages/contacts");
      setContacts(response.data || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load employees.");
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => { void loadContacts(); }, 0);
    const intervalId = window.setInterval(() => { void loadContacts(); }, 5000);
    return () => {
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
    };
  }, [loadContacts]);

  useEffect(() => {
    if (!selectedId) {
      return undefined;
    }

    let isMounted = true;

    const loadConversation = async () => {
      try {
        setLoadingConversation(true);
        const response = await api.get(`/messages/with/${selectedId}`);
        if (!isMounted) return;
        setMessages(response.data.messages || []);
        setContacts((current) => current.map((contact) =>
          contact._id === selectedId ? { ...contact, unreadCount: 0 } : contact,
        ));
        setError("");
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || "Unable to load this conversation.");
        }
      } finally {
        if (isMounted) setLoadingConversation(false);
      }
    };

    const timerId = window.setTimeout(() => { void loadConversation(); }, 0);
    const intervalId = window.setInterval(() => { void loadConversation(); }, 5000);

    return () => {
      isMounted = false;
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
    };
  }, [selectedId]);

  const lastMessageId = messages[messages.length - 1]?._id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lastMessageId]);

  const selectContact = (contactId) => {
    setDraft("");
    setContacts((current) => current.map((contact) =>
      contact._id === contactId ? { ...contact, unreadCount: 0 } : contact,
    ));
    setSearchParams({ with: contactId });
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const text = draft.trim();

    if (!selectedId || !text) return;

    try {
      setSending(true);
      const response = await api.post("/messages", {
        recipient: selectedId,
        text,
      });
      setMessages((current) => [...current, response.data]);
      setDraft("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
        <p className="text-xs font-bold tracking-[0.18em] text-blue-600">TEAM MESSAGING</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Messages</h1>
        <p className="mt-2 text-slate-500">Send private messages to active employees in your company.</p>
      </section>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="grid min-h-[620px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="border-b border-slate-200 p-4">
            <p className="font-bold text-slate-900">Employees</p>
            <label className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-blue-400 focus-within:bg-white">
              <Search size={17} className="text-slate-400" />
              <span className="sr-only">Search employees</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people..." className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-slate-400" />
            </label>
          </div>
          <div className="max-h-[480px] overflow-y-auto md:max-h-[560px]">
            {loadingContacts ? <p className="p-5 text-center text-sm text-slate-500">Loading employees...</p> : filteredContacts.length === 0 ? <p className="p-5 text-center text-sm text-slate-500">No employees found.</p> : filteredContacts.map((contact) => {
              const selected = contact._id === selectedId;
              return <button key={contact._id} onClick={() => selectContact(contact._id)} className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left transition ${selected ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-bold text-white">{contact.name?.charAt(0)?.toUpperCase() || "U"}</span>
                <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="block truncate font-semibold text-slate-800">{contact.name}</span>{contact.unreadCount > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">{contact.unreadCount > 99 ? "99+" : contact.unreadCount}</span>}</span><span className="block truncate text-xs text-slate-500">{contact.role}</span></span>
              </button>;
            })}
          </div>
        </aside>

        <div className="flex min-h-[470px] flex-col">
          {!selectedId ? <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><div className="rounded-2xl bg-blue-50 p-4 text-blue-600"><MessageCircle size={34} /></div><h2 className="mt-4 text-lg font-bold text-slate-800">Choose an employee</h2><p className="mt-1 max-w-sm text-sm text-slate-500">Select someone from the list to begin a private conversation.</p></div> : !selectedContact ? <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500">Loading conversation...</div> : <>
            <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-4"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 font-bold text-white">{selectedContact.name?.charAt(0)?.toUpperCase() || "U"}</span><div><h2 className="font-bold text-slate-900">{selectedContact.name}</h2><p className="text-xs text-slate-500">{selectedContact.role} · {selectedContact.email}</p></div></header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-5">
              {loadingConversation && messages.length === 0 ? <p className="py-12 text-center text-sm text-slate-500">Loading messages...</p> : messages.length === 0 ? <div className="flex h-full min-h-52 flex-col items-center justify-center text-center"><UserRound className="text-slate-300" size={30} /><p className="mt-3 text-sm text-slate-500">No messages yet. Say hello.</p></div> : messages.map((message) => {
                const isMine = String(message.sender?._id || message.sender) === String(user?.id);
                return <div key={message._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}><div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${isMine ? "rounded-br-md bg-blue-600 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}><p className="whitespace-pre-wrap break-words">{message.text}</p><p className={`mt-1 text-right text-[10px] ${isMine ? "text-blue-100" : "text-slate-400"}`}>{formatTime(message.createdAt)}</p></div></div>;
              })}
              <div ref={endRef} />
            </div>
            <form onSubmit={sendMessage} className="flex gap-3 border-t border-slate-200 bg-white p-4"><label className="sr-only" htmlFor="message-text">Message</label><textarea id="message-text" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`Message ${selectedContact.name}...`} rows="1" maxLength="2000" className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /><button type="submit" disabled={sending || !draft.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"><Send size={17} />{sending ? "Sending" : "Send"}</button></form>
          </>}
        </div>
      </section>
    </div>
  );
}

export default Messages;
