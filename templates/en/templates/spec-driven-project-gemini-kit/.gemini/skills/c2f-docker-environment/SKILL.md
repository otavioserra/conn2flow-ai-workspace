---
name: c2f-docker-environment
description: "Use this legacy, optional Docker guide only for an explicitly configured Docker host with conn2flow-app running."
user-invocable: false
---

# Conn2Flow Docker Environment (Legacy / Optional)

# ⚡ MANDATORY TRIGGER
- **TRIGGER**: Operate an explicitly configured legacy Docker environment after confirming that `conn2flow-app` is running.
- **SKIP**: SSH, API-only, native and inactive Docker environments.
- **CONSEQUENCE OF IGNORING**: Connection failures with database, incorrect runtime execution (PHP 8.2 vs 8.5) or loss of persistence in local volumes.

---

The Core REQ-314 default is SSH (HestiaCP / VM / WSL). For hosts without SSH or configured active Docker, use the remote API (`/_api/system/update`) when configured or build locally. The Core pipeline can operate without Docker. The recipes below apply to the legacy Docker runtime.

## 1. Container Structure

* **Main Container**: `conn2flow-app` (A Apache wheel + PHP 8.x).
* **Doors**: HTTP `80` (locally redirected to `8080` or port configured in docker-compose).

---

## 2. PHP Error Log Inspection

* **View Last 50 Lines of PHP Error**:
  ```bash
  docker exec conn2flow-app bash -c "tail -50 /var/log/php_errors.log"
  ```
* **Track PHP Logs in Real Time**:
  ```bash
  docker exec conn2flow-app bash -c "tail -f /var/log/php_errors.log"
  ```
* **Clear/Trun PHP Error File**:
  ```bash
  docker exec conn2flow-app bash -c "truncate -s 0 /var/log/php_errors.log"
  ```

---

## 3. PHP Command Execution in Container

* **Check PHP Version**:
  ```bash
  docker exec conn2flow-app bash -c "php -v"
  ```
* **Run Linter PHP**:
  ```bash
  docker exec conn2flow-app bash -c "php -l /caminho/do/arquivo.php"
  ```
