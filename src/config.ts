import fs from "fs";
import os from "os";
import path from "path";
import process from "process";
import {User} from "./db/schema";
import { getUser, createUser, deleteAllUsers, getUsers} from "./db/queries/users";
import { createFeed, printFeed, getFeeds, followFeed, getFeed, scrapeFeeds } from "./db/queries/feeds";
import { XMLParser } from "fast-xml-parser";
import {getFeedsFollow, deleteFeedFollow} from "./db/queries/feeds_follow";
import { getPostsForUser } from "./db/queries/posts";

type Config = {
    dbUrl: string;
    currentUserName: string;
};
type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;
export type CommandsRegistry = Record<string, CommandHandler>;

type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;


type middlewareLoggedIn = (handler: UserCommandHandler) => CommandHandler;

export function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
    return async (cmdName: string, ...args: string[]) => {
        const currentUserName = readConfig().currentUserName;
        const user = await getUser(currentUserName);
        if (!user) {
            throw new Error("User not found");
        }
        return await handler(cmdName, user, ...args);
    };
    
}

export async function fetchFeed(feedURL: string): Promise<{
    channel: {
        title: string;
        link: string;
        description: string;
    };
    items: Array<{ title: string; link: string; description: string; pubDate: string }>;
}>{
    const response = await fetch(feedURL, {
        headers: {
            "User-Agent": "gator"
        }
    });
    const responseText = await response.text();
    const parser = new XMLParser({ processEntities: false });
    const parsedFeed = parser.parse(responseText) as Record<string, any>;

    const channel = parsedFeed?.rss?.channel;

    if (channel === undefined || channel === null || typeof channel !== "object") {
        throw new Error("Feed is missing a channel field");
    }

    const title = channel.title;
    const link = channel.link;
    const description = channel.description;

    if (typeof title !== "string" || title.trim() === "") {
        throw new Error("Feed channel is missing a valid title");
    }

    if (typeof link !== "string" || link.trim() === "") {
        throw new Error("Feed channel is missing a valid link");
    }

    if (typeof description !== "string" || description.trim() === "") {
        throw new Error("Feed channel is missing a valid description");
    }

    const rawItems = channel.item;
    let items: Array<Record<string, any>> = [];

    if (rawItems !== undefined && rawItems !== null) {
        if (Array.isArray(rawItems)) {
            items = rawItems;
        } else if (typeof rawItems === "object") {
            items = [rawItems];
        }
    }

    const validItems = 
        items.filter((item) => item !== null && typeof item === "object")
        .map((item) => {
            const itemTitle = item?.title;
            const itemLink = item?.link;
            const itemDescription = item?.description;
            const pubDate = item?.pubDate;

            if (
                typeof itemTitle !== "string" || itemTitle.trim() === "" ||
                typeof itemLink !== "string" || itemLink.trim() === "" ||
                typeof itemDescription !== "string" || itemDescription.trim() === "" ||
                typeof pubDate !== "string" || pubDate.trim() === ""
            ) {
                return null;
            }

            return {
                title: itemTitle,
                link: itemLink,
                description: itemDescription,
                pubDate
            };
        })
        .filter((item): item is { title: string; link: string; description: string; pubDate: string } => item !== null);

    return {
        channel: {
            title,
            link,
            description
        },
        items: validItems
    };
}

export async function handlerGetFeeds() {
    const feeds = await getFeeds();
    console.log(`feeds list: \n${feeds.map((f) => `- ${f.name} (${f.url}) created by ${f.userName}`).join("\n")}`);
}
export async function handlerAddFeed (cmdName: string,user: User, ...args: string[]) : Promise<void> {
    if(args.length !== 2){
        throw new Error("add-feed handler expects two arguments: name and url");
    }

    const [name, url] = args;
    const currentUser = user.name; 
    const result = await createFeed(name, url, currentUser);
    console.log(`Feed has been added successfully for user ${currentUser}.`);
    printFeed(result, await getUser(currentUser));

    await followFeed(url, currentUser);
}

export async function handlerUnfollow (cmdName: string,user : User, ...args: string[]) : Promise<void> {
    if(args.length !== 1){
        throw new Error("unfollow handler expects a single url argument");
    }

    const [url] = args;
    const feed = await getFeed(url);
    const result = await deleteFeedFollow(user.id, feed.id);
    console.log(`user ${user.name} unfollowed feed: ${result.feedId}`);
}

export async function handlerFollowing(cmdName: string, ...args: string[]) : Promise<void> {
    const currentUserName = readConfig().currentUserName;
    const followedFeeds = await getFeedsFollow(readConfig().currentUserName);
    console.log(`Followed feeds for ${currentUserName}: \n${followedFeeds.map((f) => `- ${f.name} (${f.url})`).join("\n")}`);
}
export async function handlerFollow (cmdName: string, ...args: string[]) : Promise<void> {
    if(args.length !== 1){
        throw new Error("follow handler expects a single url argument");
    }

    const [url] = args;
    const currentUser = readConfig().currentUserName;
    const { feed, user } = await followFeed(url, currentUser);

    console.log(`Followed feed: ${feed.name}`);
    console.log(`Current user: ${user.name}`);
}

export async function handlerBrowse(cmdName: string, ...args: string[]): Promise<void> {
    const currentUserName = readConfig().currentUserName;
    const limit = args.length > 0 ? Number(args[0]) : 2;

    if (!Number.isInteger(limit) || limit <= 0) {
        throw new Error("browse expects an optional positive integer limit");
    }

    const posts = await getPostsForUser(currentUserName, limit);

    console.log(`Latest posts for ${currentUserName}:`);
    for (const post of posts) {
        console.log(`- ${post.title} (${post.feedName})`);
    }
}

export async function handlerReset (cmdName: string, ...args: string[]) : Promise<void> {
    await deleteAllUsers();
    await createUser("guest");
    setUser("guest");
    
    console.log(`Reset has been done successfully. Current user has been cleared.`);

}
export async function handlerUsersList (cmdName: string, ...args: string[]) : Promise<void> {
    const users = await getUsers();   
    const currentUser = readConfig().currentUserName; 

    console.log(`users list: \n${users.map((u) => `- ${u.name} ${u.name === currentUser ? "(current)" : ""}`).join("\n")}`);
}
export async function handlerLogin (cmdName: string, ...args: string[]) : Promise<void> {
    if(args.length === 0){
        throw new Error("login handler expects a single argument");
    }
    const userName = args.join(" ");
    if(!(await getUser(userName))) {
        throw new Error(`User with name ${userName} does not exist`);
    }
    setUser(userName);
    console.log(`user has been set to: ${args.join(" ")}`);
}
export async function handlerRegister (cmdName: string, ...args: string[]) : Promise<void> {
    if(args.length === 0){
        throw new Error("register handler expects a username argument");
    }
    const newUser = args.join(" ");
    await createUser(newUser);
    setUser(newUser);
    console.log(`user has been registered and set to: ${newUser}`);
}

export function parseDuration(durationStr: string): number {
    const regex = /^(\d+)(ms|s|m|h)$/;
    const match = durationStr.match(regex);

    if (!match) {
        throw new Error("Invalid duration. Use formats like 1s, 1m, 1h, or 500ms");
    }

    const value = Number(match[1]);
    const unit = match[2];

    switch (unit) {
        case "ms":
            return value;
        case "s":
            return value * 1000;
        case "m":
            return value * 60 * 1000;
        case "h":
            return value * 60 * 60 * 1000;
        default:
            throw new Error("Unsupported duration unit");
    }
}

export async function handlerAgg (cmdName: string, ...args: string[]) : Promise<void> {
    if (args.length !== 1) {
        throw new Error("agg handler expects a single duration argument like 1m");
    }

    const [durationStr] = args;
    const timeBetweenRequests = parseDuration(durationStr);

    console.log(`Collecting feeds every ${durationStr}`);

    const handleError = (error: unknown) => {
        console.error(error);
    };

    scrapeFeeds().catch(handleError);

    const interval = setInterval(() => {
        scrapeFeeds().catch(handleError);
    }, timeBetweenRequests);

    await new Promise<void>((resolve) => {
        process.on("SIGINT", () => {
            console.log("Shutting down feed aggregator...");
            clearInterval(interval);
            resolve();
        });
    });
}

export function registerCommand(registry: CommandsRegistry, 
    cmdName: string, handler: CommandHandler) : void {
    if(registry[cmdName]) {
        throw new Error(`Command ${cmdName} is already registered`);
    }
    registry[cmdName] = handler;
}
export async function runCommand(registry: CommandsRegistry, cmdName: string, ...args: string[]): Promise<void> {
    const handler = registry[cmdName];  
    if(!handler) {
        throw new Error(`Command ${cmdName} is not registered`);
    }
    await handler(cmdName, ...args);
}
function getConfigFilePath(): string {
    const homeDir = os.homedir();
    return path.join(homeDir, ".gatorconfig.json");
}

function writeConfig(cfg: Config): void {
    const configFilePath = getConfigFilePath();
    const data = {
        db_url: cfg.dbUrl,
        current_user_name: cfg.currentUserName
    };
    fs.writeFileSync(configFilePath, JSON.stringify(data, null, 2), "utf-8");

}

function validateConfig(rawConfig: any): Config {
    if(!rawConfig || typeof rawConfig !== "object") {
        throw new Error("Invalid configuration format");
    }
    else if (!rawConfig["db_url"]) {    
        throw new Error("Missing db_url in configuration");
    }
    else if (!rawConfig["current_user_name"]) {
        throw new Error("Missing current_user_name in configuration");
    }
    return {
        dbUrl: rawConfig["db_url"],
        currentUserName: rawConfig["current_user_name"]
    };
}
export function readConfig(): Config {
    const configFilePath = getConfigFilePath();
    if (!fs.existsSync(configFilePath)) {
        throw new Error("Configuration file does not exist");
    }
    const rawConfig = JSON.parse( fs.readFileSync( configFilePath, "utf-8") );
    return validateConfig(rawConfig);
}

export function setUser(newUserName: string): void {
    const config = { dbUrl: readConfig().dbUrl, currentUserName: newUserName };
    writeConfig(config);
}
