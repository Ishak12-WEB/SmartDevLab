# SmartDevLab

Small 4-page web app that demonstrates four design patterns. No build step, no dependencies — plain HTML/CSS/JS.

## Run

Open `index.html` in a browser (double-click), or serve the folder:

```
python -m http.server 8765
```

then go to http://127.0.0.1:8765/

State is kept in `localStorage` and shared by the four pages.

## Pages

| Page | File | Pattern |
|---|---|---|
| Reservations | `index.html` | State + Decorator |
| Resources | `resources.html` | Factory Method |
| Temp Monitor | `monitor.html` | Observer |
| Terminal | `terminal.html` | CLI over the same engine |

## Patterns

| Pattern | File | Responsibility |
|---|---|---|
| **State** | `js/patterns/state.js` | `Reservation` delegates to `PendingState` → `ApprovedState` / `RejectedState` / `CancelledState`. Each state decides what is allowed. |
| **Factory Method** | `js/patterns/factory.js` | `ComputeFactory` / `MobileFactory` create `ComputeNode` / `MobileGear` behind one `Resource` interface. |
| **Observer** | `js/patterns/observer.js` | `TemperatureMonitor` notifies `OverheatGuard`, `Technician`, `Student`, `Terminal` and `Notification` observers (in-app bell). A second subject, `ResourceAvailabilityMonitor`, notifies **all students** via `AvailableResourceObserver` when a resource is freed (return, cancellation, auto-stop). |
| **Decorator** | `js/patterns/decorator.js` | `PyTorch` / `GpuBoost` / `AutoBackup` decorators wrap `ComputeEnvironment` to build the description and quota cost. |

`js/core/platform.js` is the single engine that wires the patterns to the pages.

## Roles (fake login, no password)

| Action | Student | Technician | Administrator |
|---|---|---|---|
| Reserve / deploy / scan / return / cancel | own only | — | — |
| Create resource (Factory) | — | yes | yes |
| Simulate temperature (Observer) | — | yes | yes |
| Isolate / restore hardware | — | yes | yes |
| Unblock student / add quota | — | — | yes |

Rules live in `platform.js` (`isStudent`, `isStaff`, `isAdmin`, `ownsReservation`); the UI only mirrors them.

## Size

11 active JS files ≈ 1 800 lines (patterns alone ≈ 470).
`js/app.js` is the old single-page version and is not loaded by any page.
