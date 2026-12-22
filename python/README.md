# SmartDevLab - Python terminal demo

A small Python app that demonstrates **four design patterns**.
Standard library only, no install.

## Run

```powershell
cd smartdevlab_py
python main.py
```

Or double-click `run.bat`, or `.\run.ps1`.

## The four patterns

### 1. State - `patterns/state.py`

A reservation changes behaviour with its state:

```
PendingState --(rules ok)--> ApprovedState
             --(rules ko)--> RejectedState
ApprovedState --(cancel)----> CancelledState
```

`PendingState` checks the rules (blocked? available? enough quota?) and moves
to `ApprovedState` or `RejectedState`. `ApprovedState.cancel()` refunds the
quota and releases the node. `Reservation` is the **context**: it stores the
current state object and delegates `process()` / `cancel()` to it.

Used by: `SmartDevLabPlatform.reserve()` and `.cancel()`.

### 2. Factory Method - `patterns/factory.py`

`ComputeFactory` builds a `ComputeNode`, `MobileFactory` builds a `MobileGear`.
The engine calls `factory.create_resource(config)` and never names the concrete
class. Adding a new product = one new class + one new factory.

Used by: `_create_resource()` (startup and "Create hardware").

### 3. Observer - `patterns/observer.py`

`TemperatureMonitor` is the subject. On every change it notifies four observers:

- `TerminalObserver` logs it,
- `TechnicianObserver` alerts the technician,
- `StudentObserver` warns the student running the job,
- `OverheatGuardObserver` stops the session after 5+ minutes above 85 C.

Used by: `set_temperature()` and `_auto_stop()`.

### 4. Decorator - `patterns/decorator.py`

`ComputeEnvironment` costs 1h/h. `PyTorchDecorator` (+1), `GpuBoostDecorator`
(+2) and `AutoBackupDecorator` (+1) wrap it at runtime. No subclass per
combination: `build_decorated_environment(["pytorch", "gpu"])` stacks them.

Used by: `reserve()` and the live preview in `main.py`.

## How they work together

```
Student picks a resource + hours + add-ons
        |
        +-- Decorator -> description + cost per hour
        +-- State     -> Approved / Rejected (quota, availability, blocked)
        +-- Factory   -> creates the hardware objects
        +-- Observer  -> reacts when the temperature rises
```

## Roles (fake login, no password)

| Action | Student | Technician | Administrator |
|---|---|---|---|
| Reserve / deploy / cancel | own only | - | - |
| Create hardware (Factory) | - | yes | yes |
| Simulate temperature (Observer) | - | yes | yes |
| Unblock student / add quota | - | - | yes |

## 2-minute demo

1. Login `1` -> `1` (Amine, 20h).
2. `1` New reservation -> `1` -> `2` hours -> `pytorch gpu`
   -> `Base Linux Container + PyTorch AI + GPU Boost = 4h/h -> 8h total` -> Approved.
3. `3` Deploy -> SSH line with the decorated environment.
4. `5` Switch user -> `2` Technician -> `1` Karim.
5. `3` Simulate temperature -> `1` -> `92` -> `6`
   -> the four observers react; OverheatGuard stops the session and refunds hours.
6. `4` Switch user -> `3` Administrator -> `1` Nadia -> `4` Unblock -> `3` Youssef.

## Kept small on purpose

Removed from the web version: mobile QR scan / gear return, maintenance
isolation, observer history page, terminal logs. What remains is one clear
trigger per pattern.

## Files

```
smartdevlab_py/
├── main.py              menus
├── run.bat              double-click launcher
├── run.ps1              PowerShell launcher
├── core/platform.py     engine + role rules
├── models/users.py      User / Student / Technician / Administrator
└── patterns/
    ├── state.py         State
    ├── factory.py       Factory Method
    ├── observer.py      Observer
    └── decorator.py     Decorator
```
