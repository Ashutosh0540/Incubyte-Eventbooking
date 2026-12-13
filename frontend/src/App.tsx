import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest, getCsrfToken, clearCsrfToken } from "./api";
import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "./components/ui/card";
import { Input } from "./components/ui/input";
import { BentoGrid, BentoGridItem } from "./components/ui/bento-grid";
import { CalendarIcon, CheckIcon, ChevronRightIcon, ClockIcon, CompassIcon, FilterIcon, LogOutIcon, MapPinIcon, SearchIcon, ShieldIcon, TicketIcon, UserIcon, XIcon } from "./components/icons";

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
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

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
    return (
      <main className="loading-shell" aria-busy="true" aria-label="Loading events">
        <div className="loading-brand"><span className="brand-mark">I</span><span>Incubyte</span></div>
        <div className="loading-card"><div className="skeleton skeleton-title" /><div className="skeleton skeleton-line" /><div className="skeleton-grid"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div></div>
      </main>
    );
  }

  const goTo = (target: Page) => setPage(target);
  const navigation = user ? (
    <nav className="workspace-nav" aria-label="Main navigation">
      <Button variant={page === "events" ? "nav-active" : "nav"} onClick={() => goTo("events")} aria-current={page === "events" ? "page" : undefined}><CompassIcon />Events</Button>
      <Button variant={page === "bookings" ? "nav-active" : "nav"} onClick={() => goTo("bookings")} aria-current={page === "bookings" ? "page" : undefined}><TicketIcon />My bookings</Button>
      {user.role === "ADMIN" && <Button variant={page === "admin" ? "nav-active" : "nav"} onClick={() => goTo("admin")} aria-current={page === "admin" ? "page" : undefined}><ShieldIcon />Event management</Button>}
    </nav>
  ) : (
    <div className="auth-nav" role="group" aria-label="Authentication">
      <Button variant={authMode === "login" ? "nav-active" : "nav"} onClick={() => setAuthMode("login")}>Sign in</Button>
      <Button variant={authMode === "register" ? "nav-active" : "nav"} onClick={() => setAuthMode("register")}>Register</Button>
    </div>
  );

  return (
    <div className="app-frame">
      <aside className="sidebar" aria-label="Workspace sidebar">
        <a className="brand-lockup" href="#main-content" aria-label="Incubyte Event Ticket Booking home">
          <span className="brand-mark">I</span><span className="brand-name">incubyte</span>
        </a>
        <div className="sidebar-label">WORKSPACE</div>
        {navigation}
        <div className="sidebar-bottom">
          <span className="sidebar-status"><span className="status-dot" />Booking system online</span>
          <span className="sidebar-version">Incubyte Events <span>v1.0</span></span>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <a className="mobile-brand" href="#main-content"><span className="brand-mark">I</span><span>Incubyte</span></a>
          <div className="mobile-navigation">{navigation}</div>
          <div className="topbar-user">
            {user ? <><span className="user-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span><span className="user-name">{user.name}</span><Button variant="icon" aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => void logout()}><LogOutIcon /></Button></> : <span className="secure-note"><ShieldIcon />Secure ticket booking</span>}
          </div>
        </header>

        <main id="main-content" className="page-container">
          <h1 className="visually-hidden">Event Ticket Booking</h1>
          {error && <div className="toast toast-error" role="alert"><span className="toast-symbol"><XIcon /></span><span>{error}</span><Button variant="icon" aria-label="Dismiss error" onClick={() => setError("")}><XIcon /></Button></div>}
          {notice && <div className="toast toast-success" role="status"><span className="toast-symbol"><CheckIcon /></span><span>{notice}</span><Button variant="icon" aria-label="Dismiss notification" onClick={() => setNotice("")}><XIcon /></Button></div>}

          {!user && <AuthPanel mode={authMode} busy={busy} onModeChange={setAuthMode} onSubmit={(event) => void handleAuth(event)} />}

          <section aria-labelledby="page-heading" className="page-section">
            <div className="page-heading-row">
              <div>
                <div className="eyebrow">{page === "admin" ? "WORKSPACE ADMIN" : page === "bookings" ? "YOUR ACCOUNT" : "DISCOVER"}</div>
                <h1 id="page-heading">{visibleTitle}</h1>
                <p className="page-subtitle">{page === "admin" ? "Create and manage events for your audience." : page === "bookings" ? "Keep track of your tickets and upcoming plans." : "Find your next memorable experience."}</p>
              </div>
              {page === "events" && <Button variant="outline" disabled={busy} onClick={() => void refreshEvents().catch((loadError) => setError(messageFor(loadError)))}><span className={busy ? "refresh-icon is-spinning" : "refresh-icon"}>↻</span><span className="hide-small">Refresh</span></Button>}
            </div>

            {page === "events" && <>
              <Card className="filter-card">
                <CardHeader className="filter-header"><div><div className="section-kicker"><FilterIcon /> FILTER EVENTS</div><h2>Find the right event</h2></div><span className="filter-hint">All date and price ranges are inclusive</span></CardHeader>
                <CardContent>
                  <form className="filter-grid" onSubmit={(event) => void searchEvents(event)}>
                    <Field label="Event name" icon={<SearchIcon />}><Input placeholder="Search by name" value={filters.name} onChange={(event) => setFilters({ ...filters, name: event.target.value })} /></Field>
                    <Field label="Venue" icon={<MapPinIcon />}><Input placeholder="City or venue" value={filters.venue} onChange={(event) => setFilters({ ...filters, venue: event.target.value })} /></Field>
                    <Field label="Category"><Input placeholder="Music, tech, art…" value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })} /></Field>
                    <Field label="Starts after"><Input type="date" value={filters.startDate} onChange={(event) => setFilters({ ...filters, startDate: event.target.value })} /></Field>
                    <Field label="Ends before"><Input type="date" value={filters.endDate} onChange={(event) => setFilters({ ...filters, endDate: event.target.value })} /></Field>
                    <Field label="Min. price" prefix="₹"><Input type="number" min="0" step="0.01" placeholder="Any" value={filters.minPrice} onChange={(event) => setFilters({ ...filters, minPrice: event.target.value })} /></Field>
                    <Field label="Max. price" prefix="₹"><Input type="number" min="0" step="0.01" placeholder="Any" value={filters.maxPrice} onChange={(event) => setFilters({ ...filters, maxPrice: event.target.value })} /></Field>
                    <div className="filter-actions"><Button type="submit" variant="primary" disabled={busy}><SearchIcon />{busy ? "Searching…" : "Search events"}</Button><Button type="button" variant="ghost" onClick={() => { setFilters({ name: "", venue: "", category: "", startDate: "", endDate: "", minPrice: "", maxPrice: "" }); void refreshEvents().catch((loadError) => setError(messageFor(loadError))); }}>Clear filters</Button></div>
                  </form>
                </CardContent>
              </Card>

              <div className="results-heading"><div><h2>Upcoming events</h2><p>{events.length} {events.length === 1 ? "event" : "events"} available</p></div><span className="results-indicator"><span className="status-dot" />Live availability</span></div>
              {events.length === 0 ? <EmptyState icon={<CalendarIcon />} title="No events found" description="Try adjusting your filters or clear them to see all upcoming events." action={<Button variant="outline" onClick={() => { setFilters({ name: "", venue: "", category: "", startDate: "", endDate: "", minPrice: "", maxPrice: "" }); void refreshEvents().catch((loadError) => setError(messageFor(loadError))); }}>Clear filters</Button>} /> : (
                <BentoGrid className="event-grid">
                  {events.map((eventItem) => <EventCard key={eventItem.id} eventItem={eventItem} quantity={quantities[eventItem.id] ?? "1"} user={user} busy={busy} onQuantity={(value) => setQuantities({ ...quantities, [eventItem.id]: value })} onBook={() => void book(eventItem)} onDetails={() => setSelectedEvent(eventItem)} />)}
                </BentoGrid>
              )}
              <footer className="page-footer"><span>© 2026 Incubyte Events</span><span>Thoughtfully planned. Beautifully experienced.</span></footer>
            </>}

            {page === "bookings" && user && <>
              <div className="results-heading"><div><h2>Your bookings</h2><p>{bookings.length} {bookings.length === 1 ? "booking" : "bookings"} on your account</p></div></div>
              {bookings.length === 0 ? <EmptyState icon={<TicketIcon />} title="Your next experience is waiting" description="Explore upcoming events and your confirmed tickets will appear here." action={<Button variant="primary" onClick={() => setPage("events")}>Browse events<ChevronRightIcon /></Button>} /> : <div className="booking-grid">
                {bookings.map((booking) => {
                  const started = new Date(booking.event.startsAt).getTime() <= Date.now();
                  return <Card key={booking.bookingId} className="booking-card">
                    <CardHeader className="booking-card-header"><div className="booking-code">{booking.event.eventCode}</div><Badge variant={booking.status === "CONFIRMED" ? "success" : "neutral"}><span className="badge-dot" />{booking.status}</Badge></CardHeader>
                    <CardContent><h3>{booking.event.name}</h3><div className="booking-meta"><span><MapPinIcon />{booking.event.venue}</span><span><CalendarIcon />{formatEventDate(booking.event.startsAt)}</span></div><div className="booking-summary"><div><span className="muted-label">TICKETS</span><strong>{booking.tickets} <span>{booking.tickets === 1 ? "ticket" : "tickets"}</span></strong></div><div className="summary-total"><span className="muted-label">TOTAL PAID</span><strong>₹{booking.totalPrice}</strong></div></div></CardContent>
                    {booking.status === "CONFIRMED" && !started && <CardFooter><Button variant="destructive-outline" disabled={busy} onClick={() => void cancel(booking)}>Cancel booking</Button></CardFooter>}
                  </Card>;
                })}
              </div>}
            </>}

            {page === "admin" && user?.role === "ADMIN" && <AdminWorkspace events={events} busy={busy} eventForm={eventForm} setEventForm={setEventForm} editingId={editingId} onSubmit={(event) => void saveEvent(event)} onEdit={beginEdit} onStopEdit={() => { setEditingId(null); setEventForm(emptyEventForm); }} onDelete={(eventItem) => void removeEvent(eventItem)} seatInputs={seatInputs} setSeatInputs={setSeatInputs} onAddSeats={addSeats} />}
          </section>
        </main>
      </div>

      {selectedEvent && <EventDetailsDialog eventItem={selectedEvent} quantity={quantities[selectedEvent.id] ?? "1"} user={user} busy={busy} onQuantity={(value) => setQuantities({ ...quantities, [selectedEvent.id]: value })} onBook={() => void book(selectedEvent)} onClose={() => setSelectedEvent(null)} onAuth={() => { setSelectedEvent(null); setAuthMode("login"); document.querySelector("#auth-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }); }} />}
    </div>
  );
}

function Field({ label, icon, prefix, children }: { label: string; icon?: React.ReactNode; prefix?: string; children: React.ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span><span className={`field-control ${icon ? "has-icon" : ""} ${prefix ? "has-prefix" : ""}`}>{icon && <span className="field-leading-icon">{icon}</span>}{prefix && <span className="field-prefix">{prefix}</span>}{children}</span></label>;
}

function AuthPanel({ mode, busy, onModeChange, onSubmit }: { mode: "login" | "register"; busy: boolean; onModeChange: (mode: "login" | "register") => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <section id="auth-panel" className="auth-layout" aria-labelledby="auth-heading">
    <div className="auth-intro"><Badge variant="accent"><ShieldIcon /> SECURE CHECKOUT</Badge><h2>Make plans <br /><span>worth remembering.</span></h2><p>Discover experiences and book your place with confidence. Your tickets and account details stay private.</p><div className="auth-promise"><span className="promise-icon"><CheckIcon /></span><span>Secure booking, protected by a private browser session</span></div></div>
    <Card className="auth-card"><CardHeader className="auth-card-header"><div className="auth-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "auth-tab is-active" : "auth-tab"} onClick={() => onModeChange("login")}>Sign in</button><button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "auth-tab is-active" : "auth-tab"} onClick={() => onModeChange("register")}>Create account</button></div><h2 id="auth-heading">{mode === "login" ? "Welcome back" : "Create your account"}<span>Enter your details to {mode === "login" ? "continue to your account" : "get started"}.</span></h2></CardHeader>
      <CardContent><form className="auth-form" onSubmit={onSubmit}>{mode === "register" && <Field label="Full name"><Input name="name" autoComplete="name" placeholder="Your name" required maxLength={120} /></Field>}<Field label="Email"><Input name="email" type="email" autoComplete="email" placeholder="name@example.com" required maxLength={254} /></Field><Field label="Password"><Input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "login" ? "Enter your password" : "At least 12 characters"} required minLength={mode === "login" ? 1 : 12} maxLength={72} /></Field><Button type="submit" variant="primary" className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}<ChevronRightIcon /></Button></form><p className="auth-privacy"><ShieldIcon />Your authentication stays in a secure HttpOnly cookie.</p></CardContent>
    </Card>
  </section>;
}

function EventCard({ eventItem, quantity, user, busy, onQuantity, onBook, onDetails }: { eventItem: EventItem; quantity: string; user: User | null; busy: boolean; onQuantity: (value: string) => void; onBook: () => void; onDetails: () => void }) {
  const soldOut = eventItem.availableSeats === 0;
  return <BentoGridItem className="event-grid-item">
    <article className="event-card-content">
      <div className="event-card-top"><Badge variant="accent">{eventItem.category}</Badge>{soldOut && <Badge variant="danger">Sold out</Badge>}</div>
      <p className="event-code">{eventItem.eventCode}</p><h3>{eventItem.name}</h3>
      <div className="event-facts"><span><MapPinIcon />{eventItem.venue}</span><span><CalendarIcon />{formatEventDate(eventItem.startsAt)}</span></div>
      <div className="event-capacity"><div className="capacity-track"><span style={{ width: `${Math.min(100, Math.max(0, ((eventItem.totalSeats - eventItem.availableSeats) / Math.max(1, eventItem.totalSeats)) * 100))}%` }} /></div><span>{soldOut ? "Fully booked" : `${eventItem.availableSeats} seats available`}</span></div>
      <div className="event-card-bottom"><div className="event-price"><strong>₹{eventItem.ticketPrice}</strong><span>per ticket</span></div><Button variant="text" onClick={onDetails}>Details<ChevronRightIcon /></Button></div>
      <div className="event-book-row">{user ? <><label className="visually-hidden" htmlFor={`qty-${eventItem.id}`}>Tickets for {eventItem.name}</label><Input id={`qty-${eventItem.id}`} className="quantity-input" type="number" min="1" max={eventItem.availableSeats} value={quantity} onChange={(event) => onQuantity(event.target.value)} disabled={soldOut} /><Button variant="primary" disabled={busy || soldOut || Number(quantity) < 1 || Number(quantity) > eventItem.availableSeats} onClick={onBook}>{soldOut ? "Sold out" : "Book tickets"}<ChevronRightIcon /></Button></> : <Button variant="outline" className="book-signin" disabled><UserIcon />Sign in to book</Button>}</div>
    </article>
  </BentoGridItem>;
}

function EventDetailsDialog({ eventItem, quantity, user, busy, onQuantity, onBook, onClose, onAuth }: { eventItem: EventItem; quantity: string; user: User | null; busy: boolean; onQuantity: (value: string) => void; onBook: () => void; onClose: () => void; onAuth: () => void }) {
  const dialogRef = useCallback((node: HTMLDialogElement | null) => { if (node && !node.open) node.showModal(); }, []);
  return <dialog ref={dialogRef} className="event-dialog" aria-labelledby="event-dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-header"><Badge variant="accent">{eventItem.category}</Badge><Button variant="icon" aria-label="Close event details" onClick={onClose}><XIcon /></Button></div><p className="event-code">{eventItem.eventCode}</p><h2 id="event-dialog-title">{eventItem.name}</h2><p className="dialog-description">Join us for an upcoming experience at {eventItem.venue}.</p>
    <div className="dialog-facts"><div><CalendarIcon /><span><b>Date and time</b>{formatEventDate(eventItem.startsAt)}</span></div><div><MapPinIcon /><span><b>Venue</b>{eventItem.venue}</span></div><div><ClockIcon /><span><b>Availability</b>{eventItem.availableSeats} of {eventItem.totalSeats} seats</span></div></div>
    <div className="dialog-price"><span>Ticket price</span><strong>₹{eventItem.ticketPrice}<small> / ticket</small></strong></div>
    {user ? <div className="dialog-actions"><label className="field"><span className="field-label">Tickets</span><Input type="number" min="1" max={eventItem.availableSeats} value={quantity} onChange={(event) => onQuantity(event.target.value)} disabled={eventItem.availableSeats === 0} /></label><Button variant="primary" disabled={busy || eventItem.availableSeats === 0 || Number(quantity) < 1 || Number(quantity) > eventItem.availableSeats} onClick={onBook}>{eventItem.availableSeats === 0 ? "Sold out" : "Book tickets"}<ChevronRightIcon /></Button></div> : <Button variant="primary" className="dialog-full-button" onClick={onAuth}>Sign in to book<ChevronRightIcon /></Button>}
  </dialog>;
}

function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }) {
  return <Card className="empty-state"><div className="empty-icon">{icon}</div><h2>{title}</h2><p>{description}</p>{action}</Card>;
}

function AdminWorkspace({ events, busy, eventForm, setEventForm, editingId, onSubmit, onEdit, onStopEdit, onDelete, seatInputs, setSeatInputs, onAddSeats }: { events: EventItem[]; busy: boolean; eventForm: EventForm; setEventForm: (form: EventForm) => void; editingId: string | null; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onEdit: (eventItem: EventItem) => void; onStopEdit: () => void; onDelete: (eventItem: EventItem) => void; seatInputs: Record<string, string>; setSeatInputs: (inputs: Record<string, string>) => void; onAddSeats: (eventItem: EventItem) => Promise<void> }) {
  return <div className="admin-layout">
    <Card className="admin-form-card"><CardHeader className="admin-form-header"><div className="admin-form-icon"><CalendarIcon /></div><div><Badge variant="neutral">EVENT SETUP</Badge><h2>{editingId ? "Edit event" : "Create an event"}</h2><p>{editingId ? "Keep the details up to date for your audience." : "Add an upcoming experience to your event calendar."}</p></div></CardHeader><CardContent><form className="admin-form" onSubmit={onSubmit}>
      <Field label="Event code"><Input required maxLength={80} placeholder="e.g. SUMMER-MUSIC-26" value={eventForm.eventCode} onChange={(event) => setEventForm({ ...eventForm, eventCode: event.target.value })} /></Field>
      <Field label="Event name"><Input required maxLength={120} placeholder="Give your event a name" value={eventForm.name} onChange={(event) => setEventForm({ ...eventForm, name: event.target.value })} /></Field>
      <div className="admin-form-two"><Field label="Venue"><Input required maxLength={160} placeholder="Venue or location" value={eventForm.venue} onChange={(event) => setEventForm({ ...eventForm, venue: event.target.value })} /></Field><Field label="Category"><Input required maxLength={80} placeholder="Category" value={eventForm.category} onChange={(event) => setEventForm({ ...eventForm, category: event.target.value })} /></Field></div>
      <Field label="Date and time"><Input required type="datetime-local" value={eventForm.startsAt} onChange={(event) => setEventForm({ ...eventForm, startsAt: event.target.value })} /></Field>
      <div className="admin-form-two"><Field label="Ticket price" prefix="₹"><Input required type="number" min="0" step="0.01" value={eventForm.ticketPrice} onChange={(event) => setEventForm({ ...eventForm, ticketPrice: event.target.value })} /></Field><Field label="Total seats"><Input required type="number" min="0" step="1" value={eventForm.totalSeats} onChange={(event) => setEventForm({ ...eventForm, totalSeats: event.target.value })} /></Field></div>
      <div className="admin-form-actions"><Button type="submit" variant="primary" disabled={busy}>{editingId ? "Save changes" : "Create event"}<ChevronRightIcon /></Button>{editingId && <Button type="button" variant="outline" onClick={onStopEdit}>Cancel editing</Button>}</div>
    </form></CardContent></Card>
    <section className="admin-events" aria-labelledby="admin-events-heading"><div className="admin-list-heading"><div><div className="section-kicker"><CalendarIcon /> LIVE INVENTORY</div><h2 id="admin-events-heading">Manage events</h2></div><Badge variant="neutral">{events.length} listed</Badge></div>
      {events.length === 0 ? <EmptyState icon={<CalendarIcon />} title="No events yet" description="Create your first event to begin building your calendar." /> : <div className="admin-event-list">{events.map((eventItem) => <Card key={eventItem.id} className="admin-event-card"><CardContent><div className="admin-event-head"><div className="admin-event-info"><Badge variant="accent">{eventItem.category}</Badge><h3>{eventItem.name}</h3><p><MapPinIcon />{eventItem.venue} <span aria-hidden="true">·</span> {formatEventDate(eventItem.startsAt)}</p></div><div className="admin-event-buttons"><Button variant="outline" onClick={() => onEdit(eventItem)}>Edit</Button><Button variant="destructive-outline" disabled={busy} onClick={() => onDelete(eventItem)}>Delete</Button></div></div>
        <div className="admin-inventory"><div><span className="muted-label">AVAILABLE</span><strong>{eventItem.availableSeats} <small>/ {eventItem.totalSeats}</small></strong></div><div className="capacity-track"><span style={{ width: `${Math.min(100, Math.max(0, ((eventItem.totalSeats - eventItem.availableSeats) / Math.max(1, eventItem.totalSeats)) * 100))}%` }} /></div><form className="add-seats-form" onSubmit={(event) => { event.preventDefault(); void onAddSeats(eventItem); }}><label className="visually-hidden" htmlFor={`seats-${eventItem.id}`}>Seats to add for {eventItem.name}</label><Input id={`seats-${eventItem.id}`} className="seat-input" type="number" min="1" step="1" required value={seatInputs[eventItem.id] ?? ""} onChange={(event) => setSeatInputs({ ...seatInputs, [eventItem.id]: event.target.value })} /><Button type="submit" variant="outline" disabled={busy}>Add seats</Button></form></div>
      </CardContent></Card>)}</div>}
    </section>
  </div>;
}
