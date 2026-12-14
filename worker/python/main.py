import os
import time
import requests
from dotenv import load_dotenv

load_dotenv()

APP_URL = os.getenv("APP_URL", "http://localhost:3000")
WORKER_TOKEN = os.getenv("WORKER_TOKEN", "change-me-local-worker-token")


def headers():
    return {"Authorization": f"Bearer {WORKER_TOKEN}", "Content-Type": "application/json"}


def get_pending_job():
    response = requests.get(f"{APP_URL}/api/jobs/pending", headers=headers(), timeout=20)
    response.raise_for_status()
    return response.json().get("job")


def complete_job(job_id, result):
    response = requests.post(f"{APP_URL}/api/jobs/{job_id}/complete", json={"result": result}, headers=headers(), timeout=20)
    response.raise_for_status()
    return response.json()


def fail_job(job_id, error):
    requests.post(f"{APP_URL}/api/jobs/{job_id}/fail", json={"error": str(error)}, headers=headers(), timeout=20)


def process_job(job):
    job_type = job["type"]
    payload = job.get("payload", {})

    if job_type == "FINANCIAL_SCORE":
        return {"message": "Score job recebido pelo worker local.", "payload": payload}

    if job_type == "CLASSIFY_TRANSACTIONS":
        return {"message": "Classificação local ainda será implementada.", "payload": payload}

    return {"message": f"Job {job_type} não implementado ainda.", "payload": payload}


def main():
    print("FinanceOS local worker iniciado.")
    print(f"Conectando em: {APP_URL}")

    while True:
        try:
            job = get_pending_job()
            if not job:
                print("Sem jobs pendentes.")
                time.sleep(10)
                continue

            print(f"Processando job: {job['id']} / {job['type']}")
            result = process_job(job)
            complete_job(job["id"], result)
            print("Job concluído.")
        except Exception as error:
            print(f"Erro: {error}")
            if "job" in locals() and job:
                fail_job(job["id"], error)
            time.sleep(10)


if __name__ == "__main__":
    main()
