import { Mail } from "lucide-react";
import { FaLinkedin } from "react-icons/fa";
import { SiFacebook, SiGithub, SiGmail } from "react-icons/si";
import { socialLinks } from "@/utils/site";
import ContactModal from "./ContactModal";

const Contact = () => {
    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Mail size={20}/>
                <h2 className="font-bold text-2xl">Contact me</h2>
            </div>
            <div className="flex flex-wrap gap-4">
                <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook profile">
                    <SiFacebook size={32}/>
                </a>
                <a href="mailto:zachgabriel.estrella@gmail.com" aria-label="Send an email">
                    <SiGmail size={32}/>
                </a>
                <a href={socialLinks.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub profile">
                    <SiGithub size={32}/>
                </a>
                <a href={socialLinks.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile">
                    <FaLinkedin size={32}/>
                </a>
            </div>
            <p className="text-xs text-gray-500 dark:text-white">
                Let’s connect and create something awesome together! Reach out through any of the platforms above—I’d love to hear from you.
            </p>
            <ContactModal />
        </div>
    )
}

export default Contact;
