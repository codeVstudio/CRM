import os
import re
import socket
import ipaddress
import httpx
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from typing import Dict, Any, List

def is_safe_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ["http", "https"]:
            return False
        hostname = parsed.hostname
        if not hostname:
            return False
            
        # Try to resolve IP
        ip = socket.gethostbyname(hostname)
        ip_obj = ipaddress.ip_address(ip)
        
        # Check if private/loopback/link-local/multicast
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_multicast:
            return False
            
        return True
    except Exception:
        return False

def discover_businesses(industry: str, location: str, api_key: str) -> List[Dict[str, Any]]:
    # Using Google Custom Search API as an example, configurable via api_key
    cx = os.getenv("ACQUISITION_DISCOVERY_CX", "")
    if not cx:
        raise ValueError("ACQUISITION_DISCOVERY_CX is not configured")
        
    query = f"{industry} businesses in {location}"
    with httpx.Client(timeout=10.0) as client:
        resp = client.get(
            "https://customsearch.googleapis.com/customsearch/v1",
            params={"key": api_key, "cx": cx, "q": query}
        )
        resp.raise_for_status()
        data = resp.json()
        
        results = []
        for item in data.get("items", []):
            results.append({
                "business_name": item.get("title", ""),
                "website_url": item.get("link", ""),
                "industry": industry,
                "location": location,
                "source": "Google Custom Search",
                "source_url": item.get("link", "")
            })
        return results

def extract_website_text(url: str) -> str:
    if not url:
        return "No website provided."
    if not is_safe_url(url):
        raise ValueError(f"Unsafe or invalid URL: {url}")
        
    try:
        with httpx.Client(timeout=10.0, max_redirects=3) as client:
            resp = client.get(url, headers={"User-Agent": "CodeVStudio-Research-Bot/1.0"})
            resp.raise_for_status()
            
            content_type = resp.headers.get("content-type", "")
            if "text/html" not in content_type.lower():
                return "URL does not return HTML content."
                
            soup = BeautifulSoup(resp.text, 'html.parser')
            for script in soup(["script", "style"]):
                script.extract()
                
            text = soup.get_text(separator=' ')
            text = re.sub(r'\s+', ' ', text).strip()
            return text[:10000] # Return up to 10k chars
    except Exception as e:
        return f"Failed to extract website text: {str(e)}"

def generate_research(business_name: str, industry: str, website_text: str, api_key: str) -> Dict[str, Any]:
    prompt = f"""
    Analyze the following business:
    Name: {business_name}
    Industry: {industry}
    Website Content: {website_text}
    
    Provide a JSON response with:
    1. summary (string): A short summary of what they do based on the text.
    2. website_observations (string): Observations about their web presence.
    3. missing_services (list of strings): Services they seem to lack (e.g. SEO, E-commerce).
    4. confidence (int): 0-100 score of how confident you are in these facts.
    """
    
    with httpx.Client(timeout=30.0) as client:
        resp = client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"}
            }
        )
        resp.raise_for_status()
        import json
        data = resp.json()
        content = json.loads(data["choices"][0]["message"]["content"])
        return content

def send_email(to_email: str, subject: str, content: str, api_key: str) -> str:
    # Example using Resend API
    with httpx.Client(timeout=10.0) as client:
        resp = client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "from": "Acquisition <onboarding@resend.dev>",
                "to": [to_email],
                "subject": subject,
                "text": content
            }
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("id", "UNKNOWN_ID")
