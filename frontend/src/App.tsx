import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest, getCsrfToken, clearCsrfToken } from "./api";

type User = { id: string; name: string; email: string; role: "USER" | "ADMIN" };
type EventItem = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
};
type Booking = {
  bookingId: string;
  event: { id: string; eventCode: string; name: string; venue: string; startsAt: string; deleted: boolean };
  tickets: number;
  unitPrice: string;
  totalPrice: string;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  cancelledAt: string | null;
};
type Page = "events" | "bookings" | "admin";
type EventForm = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  totalSeats: string;
};

const emptyEventForm: EventForm = {
  eventCode: "",
  name: "",
  venue: "",
  category: "",
  startsAt: "",
  ticketPrice: "",
  totalSeats: "",
};

function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function messageFor(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("events");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [filters, setFilters] = useState({ name: "", venue: "", category: "", startDate: "", endDate: "", minPrice: "", maxPrice: "" });
  const [eventForm, setEventForm] = useState<EventForm>(emptyEventForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async () => {
    const result = await apiRequest<EventItem[]>("/events");
    setEvents(result);
  }, []);

  const loadBookings = useCallback(async () => {
    const result = await apiRequest<Booking[]>("/bookings/me");
    setBookings(result);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await getCsrfToken();
        const session = await apiRequest<{ user: User }>("/auth/me");
        if (active) setUser(session.user);
      } catch {
        if (active) setUser(null);
      }
      try {
        await loadEvents();
      } catch (loadError) {
        if (active) setError(messageFor(loadError));
      } finally {
        if (active) setInitialLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadEvents]);

  useEffect(() => {
    const refreshTimer = window.setInterval(() => {
      void getCsrfToken(true).catch(() => undefined);
    }, 10 * 60 * 1000);
    return () => window.clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    if (page === "bookings" && user) {
      void loadBookings().catch((loadError: unknown) => setError(messageFor(loadError)));
    }
  }, [page, user, loadBookings]);

  const visibleTitle = useMemo(() => {
    if (page === "bookings") return "My bookings";
    if (page === "admin") return "Event management";
    return "Upcoming events";
  }, [page]);

  async function refreshEvents(): Promise<void> {
    await loadEvents();
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (authMode === "register") {
        const registered = await apiRequest<User>("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.get("name"),
            email: form.get("email"),
            password: form.get("password"),
          }),
        });
        setNotice(`Account created for ${registered.email}. Sign in to continue.`);
        setAuthMode("login");
      } else {
        const session = await apiRequest<{ user: User }>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
        });
        setUser(session.user);
        setPage("events");
        setNotice(`Welcome, ${session.user.name}.`);
      }
    } catch (authError) {
      setError(messageFor(authError));
    } finally {
      setBusy(false);
    }
  }

  async function logout(): Promise<void> {
    setBusy(true);
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
      setUser(null);
      clearCsrfToken();
      await getCsrfToken(true);
      setPage("events");
      setNotice("You are signed out.");
    } catch (logoutError) {
      setError(messageFor(logoutError));
    } finally {
      setBusy(false);
    }
  }

  async function searchEvents(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) params.set(key, value.trim());
    }
    setBusy(true);
    setError("");
    try {
      setEvents(await apiRequest<EventItem[]>(`/events/search?${params.toString()}`));
    } catch (searchError) {
      setError(messageFor(searchError));
    } finally {
      setBusy(false);
    }
  }

  async function book(eventItem: EventItem): Promise<void> {
    const quantity = Number(quantities[eventItem.id] ?? "1");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ tickets: number }>(`/events/${eventItem.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets: quantity }),
      });
      setNotice(`Booked ${result.tickets} ticket${result.tickets === 1 ? "" : "s"}.`);
      await refreshEvents();
      if (page === "bookings") await loadBookings();
    } catch (bookingError) {
      setError(messageFor(bookingError));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(booking: Booking): Promise<void> {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/bookings/${booking.bookingId}/cancel`, { method: "POST" });
      setNotice("Booking cancelled and seats returned.");
      await Promise.all([loadBookings(), refreshEvents()]);
    } catch (cancelError) {
      setError(messageFor(cancelError));
    } finally {
      setBusy(false);
    }
  }

  function beginEdit(eventItem: EventItem): void {
    setEditingId(eventItem.id);
    setEventForm({
      eventCode: eventItem.eventCode,
      name: eventItem.name,
      venue: eventItem.venue,
      category: eventItem.category,
      startsAt: new Date(eventItem.startsAt).toISOString().slice(0, 16),
      ticketPrice: eventItem.ticketPrice,
      totalSeats: String(eventItem.totalSeats),
    });
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const input = {
      ...eventForm,
      startsAt: new Date(eventForm.startsAt).toISOString(),
      totalSeats: Number(eventForm.totalSeats),
    };
    try {
      if (editingId) {
        await apiRequest(`/events/${editingId}`, { method: "PUT", body: JSON.stringify(input) });
        setNotice("Event updated.");
      } else {
        await apiRequest("/events", { method: "POST", body: JSON.stringify(input) });
        setNotice("Event created.");
      }
      setEventForm(emptyEventForm);
      setEditingId(null);
      await refreshEvents();
    } catch (eventError) {
      setError(messageFor(eventError));
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent(eventItem: EventItem): Promise<void> {
    setBusy(true);
    setError("");
    try {
      await apiRequest<void>(`/events/${eventItem.id}`, { method: "DELETE" });
      setNotice(`${eventItem.name} was removed from discovery.`);
      await refreshEvents();
    } catch (eventError) {
      setError(messageFor(eventError));
    } finally {
      setBusy(false);
    }
  }

  async function addSeats(eventItem: EventItem): Promise<void> {
    const seats = Number(seatInputs[eventItem.id]);
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/events/${eventItem.id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats }),
      });
      setNotice(`Seats added to ${eventItem.name}.`);
      setSeatInputs((previous) => ({ ...previous, [eventItem.id]: "" }));
      await refreshEvents();
    } catch (eventError) {
      setError(messageFor(eventError));
    } finally {
      setBusy(false);
    }
  }

  if (initialLoading) {
    return <main className="mx-auto max-w-6xl px-5 py-10" aria-busy="true">Loading Event Ticket Booking…</main>;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-700">Incubyte</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Event Ticket Booking</h1>
        </div>
        <nav className="flex flex-wrap items-center gap-2" aria-label="Main navigation">
          {user ? (
            <>
              <span className="mr-2 text-sm text-slate-600">{user.name}</span>
              <button className="nav-button" onClick={() => setPage("events")}>Events</button>
              <button className="nav-button" onClick={() => setPage("bookings")}>My bookings</button>
              {user.role === "ADMIN" && <button className="nav-button" onClick={() => setPage("admin")}>Admin</button>}
              <button className="nav-button" disabled={busy} onClick={() => void logout()}>Sign out</button>
            </>
          ) : (
            <>
              <button className="nav-button" onClick={() => setAuthMode("login")}>Sign in</button>
              <button className="nav-button" onClick={() => setAuthMode("register")}>Register</button>
            </>
          )}
        </nav>
      </header>

      {error && <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
      {notice && <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{notice}</p>}

      {!user && (
        <section className="mb-10 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-7" aria-labelledby="auth-heading">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 id="auth-heading" className="text-xl font-semibold">{authMode === "login" ? "Sign in to book tickets" : "Create your account"}</h2>
              <p className="mt-1 text-sm text-slate-600">Your authentication stays in a secure browser cookie.</p>
            </div>
            <div className="flex gap-2">
              <button className="nav-button" onClick={() => setAuthMode("login")}>Sign in</button>
              <button className="nav-button" onClick={() => setAuthMode("register")}>Register</button>
            </div>
          </div>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void handleAuth(event)}>
            {authMode === "register" && <label className="field">Name<input name="name" autoComplete="name" required maxLength={120} /></label>}
            <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label className="field">Password<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} required minLength={authMode === "login" ? 1 : 12} maxLength={72} /></label>
            <div className="flex items-end"><button className="primary-button w-full sm:w-auto" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create account"}</button></div>
          </form>
        </section>
      )}

      <section aria-labelledby="page-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Discover something worth going to</p>
            <h2 id="page-heading" className="text-2xl font-semibold">{visibleTitle}</h2>
          </div>
          {page === "events" && <button className="nav-button" onClick={() => void refreshEvents().catch((loadError) => setError(messageFor(loadError)))}>Refresh events</button>}
        </div>

        {page === "events" && (
          <>
            <form className="mb-6 grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => void searchEvents(event)}>
              <label className="field">Name<input value={filters.name} onChange={(event) => setFilters({ ...filters, name: event.target.value })} /></label>
              <label className="field">Venue<input value={filters.venue} onChange={(event) => setFilters({ ...filters, venue: event.target.value })} /></label>
              <label className="field">Category<input value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })} /></label>
              <label className="field">Starts on or after<input type="date" value={filters.startDate} onChange={(event) => setFilters({ ...filters, startDate: event.target.value })} /></label>
              <label className="field">Ends on or before<input type="date" value={filters.endDate} onChange={(event) => setFilters({ ...filters, endDate: event.target.value })} /></label>
              <label className="field">Minimum price<input type="number" min="0" step="0.01" value={filters.minPrice} onChange={(event) => setFilters({ ...filters, minPrice: event.target.value })} /></label>
              <label className="field">Maximum price<input type="number" min="0" step="0.01" value={filters.maxPrice} onChange={(event) => setFilters({ ...filters, maxPrice: event.target.value })} /></label>
              <div className="flex items-end gap-2"><button className="primary-button" disabled={busy}>Search</button><button className="nav-button" type="button" onClick={() => { setFilters({ name: "", venue: "", category: "", startDate: "", endDate: "", minPrice: "", maxPrice: "" }); void refreshEvents(); }}>Clear</button></div>
            </form>
            {events.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">No upcoming events match these filters.</p> : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {events.map((eventItem) => {
                  const soldOut = eventItem.availableSeats === 0;
                  return (
                    <article key={eventItem.id} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                      <div className="flex items-start justify-between gap-3">
                        <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">{eventItem.category} · {eventItem.eventCode}</p><h3 className="mt-2 text-xl font-semibold">{eventItem.name}</h3></div>
                        {soldOut && <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">Sold out</span>}
                      </div>
                      <p className="mt-3 text-sm text-slate-600">{eventItem.venue}</p>
                      <p className="mt-1 text-sm text-slate-600">{formatEventDate(eventItem.startsAt)} · {eventItem.availableSeats} seats available</p>
                      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
                        <p className="font-semibold">₹{eventItem.ticketPrice}</p>
                        <div className="flex items-center gap-2">
                          <input aria-label={`Tickets for ${eventItem.name}`} className="quantity-input" type="number" min="1" max={eventItem.availableSeats} value={quantities[eventItem.id] ?? "1"} onChange={(event) => setQuantities({ ...quantities, [eventItem.id]: event.target.value })} disabled={soldOut || !user} />
                          <button className="primary-button" disabled={busy || soldOut || !user || Number(quantities[eventItem.id] ?? 1) < 1 || Number(quantities[eventItem.id] ?? 1) > eventItem.availableSeats} onClick={() => void book(eventItem)}>{soldOut ? "Sold out" : user ? "Book" : "Sign in to book"}</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {page === "bookings" && user && (
          bookings.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">You have no bookings yet.</p> :
            <div className="grid gap-4 md:grid-cols-2">
              {bookings.map((booking) => {
                const started = new Date(booking.event.startsAt).getTime() <= Date.now();
                return <article key={booking.bookingId} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <div className="flex justify-between gap-3"><div><p className="text-xs uppercase tracking-wider text-slate-500">{booking.event.eventCode}</p><h3 className="mt-1 text-lg font-semibold">{booking.event.name}</h3></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${booking.status === "CONFIRMED" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{booking.status}</span></div>
                  <p className="mt-2 text-sm text-slate-600">{booking.event.venue} · {formatEventDate(booking.event.startsAt)}</p>
                  <p className="mt-3 text-sm">{booking.tickets} ticket{booking.tickets === 1 ? "" : "s"} · ₹{booking.totalPrice} (₹{booking.unitPrice} each)</p>
                  {booking.status === "CONFIRMED" && !started && <button className="danger-button mt-4" disabled={busy} onClick={() => void cancel(booking)}>Cancel booking</button>}
                </article>;
              })}
            </div>
        )}

        {page === "admin" && user?.role === "ADMIN" && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <form className="grid gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200" onSubmit={(event) => void saveEvent(event)}>
              <h3 className="text-lg font-semibold">{editingId ? "Update event" : "Create event"}</h3>
              <label className="field">Event code<input required maxLength={80} value={eventForm.eventCode} onChange={(event) => setEventForm({ ...eventForm, eventCode: event.target.value })} /></label>
              <label className="field">Name<input required maxLength={120} value={eventForm.name} onChange={(event) => setEventForm({ ...eventForm, name: event.target.value })} /></label>
              <label className="field">Venue<input required maxLength={160} value={eventForm.venue} onChange={(event) => setEventForm({ ...eventForm, venue: event.target.value })} /></label>
              <label className="field">Category<input required maxLength={80} value={eventForm.category} onChange={(event) => setEventForm({ ...eventForm, category: event.target.value })} /></label>
              <label className="field">Starts at<input required type="datetime-local" value={eventForm.startsAt} onChange={(event) => setEventForm({ ...eventForm, startsAt: event.target.value })} /></label>
              <label className="field">Ticket price<input required type="number" min="0" step="0.01" value={eventForm.ticketPrice} onChange={(event) => setEventForm({ ...eventForm, ticketPrice: event.target.value })} /></label>
              <label className="field">Total seats<input required type="number" min="0" step="1" value={eventForm.totalSeats} onChange={(event) => setEventForm({ ...eventForm, totalSeats: event.target.value })} /></label>
              <div className="flex gap-2"><button className="primary-button" disabled={busy}>{editingId ? "Save changes" : "Create event"}</button>{editingId && <button type="button" className="nav-button" onClick={() => { setEditingId(null); setEventForm(emptyEventForm); }}>Stop editing</button>}</div>
            </form>
            <div className="space-y-3">
              <h3 className="text-lg font-semibold">Upcoming events</h3>
              {events.map((eventItem) => <article key={eventItem.id} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold">{eventItem.name}</h4><p className="text-sm text-slate-600">{eventItem.availableSeats} of {eventItem.totalSeats} seats available</p></div><div className="flex gap-2"><button className="nav-button" onClick={() => beginEdit(eventItem)}>Edit</button><button className="danger-button" disabled={busy} onClick={() => void removeEvent(eventItem)}>Delete</button></div></div>
                <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void addSeats(eventItem); }}><input aria-label={`Seats to add for ${eventItem.name}`} className="quantity-input" type="number" min="1" step="1" required value={seatInputs[eventItem.id] ?? ""} onChange={(event) => setSeatInputs({ ...seatInputs, [eventItem.id]: event.target.value })} /><button className="nav-button" disabled={busy}>Add seats</button></form>
              </article>)}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
