import os
import sys
import httpx
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def smoke_test_providers():
    print("--- Starting Production Provider Smoke Tests ---\n")
    all_passed = True
    
    # 1. Test Discovery Provider (Google Custom Search)
    discovery_key = os.getenv("ACQUISITION_DISCOVERY_API_KEY")
    discovery_cx = os.getenv("ACQUISITION_DISCOVERY_CX")
    if discovery_key and discovery_cx:
        print("[TESTING] Discovery Provider (Google Custom Search)...")
        try:
            resp = httpx.get(
                "https://customsearch.googleapis.com/customsearch/v1",
                params={"key": discovery_key, "cx": discovery_cx, "q": "test"},
                timeout=10.0
            )
            if resp.status_code == 200:
                print("  [SUCCESS] Discovery Provider connected.")
            else:
                print(f"  [ERROR] Discovery Provider failed with status {resp.status_code}")
                all_passed = False
        except Exception as e:
            print(f"  [ERROR] Discovery Provider exception: {str(e)}")
            all_passed = False
    else:
        print("[WARNING] Discovery Provider not configured. Skipping.")

    # 2. Test AI Provider (OpenAI)
    ai_key = os.getenv("ACQUISITION_AI_API_KEY")
    if ai_key:
        print("\n[TESTING] AI Provider (OpenAI)...")
        try:
            resp = httpx.get(
                "https://api.openai.com/v1/models",
                headers={"Authorization": f"Bearer {ai_key}"},
                timeout=10.0
            )
            if resp.status_code == 200:
                print("  [SUCCESS] AI Provider connected and authenticated.")
            else:
                print(f"  [ERROR] AI Provider failed with status {resp.status_code}: {resp.text}")
                all_passed = False
        except Exception as e:
            print(f"  [ERROR] AI Provider exception: {str(e)}")
            all_passed = False
    else:
        print("\n[WARNING] AI Provider not configured. Skipping.")

    # 3. Test Email Provider (Resend)
    email_key = os.getenv("ACQUISITION_EMAIL_API_KEY")
    if email_key:
        print("\n[TESTING] Email Provider (Resend)...")
        # Just test the API key without sending an email by querying domains or just checking key format
        # Resend has a domains endpoint we can check for auth
        try:
            resp = httpx.get(
                "https://api.resend.com/domains",
                headers={"Authorization": f"Bearer {email_key}"},
                timeout=10.0
            )
            if resp.status_code == 200:
                print("  [SUCCESS] Email Provider connected and authenticated.")
            else:
                print(f"  [ERROR] Email Provider failed with status {resp.status_code}: {resp.text}")
                all_passed = False
        except Exception as e:
            print(f"  [ERROR] Email Provider exception: {str(e)}")
            all_passed = False
    else:
        print("\n[WARNING] Email Provider not configured. Skipping.")

    print("\n--- Smoke Test Summary ---")
    if all_passed:
        print("ALL CONFIGURED PROVIDERS PASSED.")
        sys.exit(0)
    else:
        print("ONE OR MORE PROVIDERS FAILED.")
        sys.exit(1)

if __name__ == "__main__":
    smoke_test_providers()
