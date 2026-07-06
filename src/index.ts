import process from "process";
import { CommandsRegistry, registerCommand, handlerLogin, 
    runCommand, handlerRegister, handlerReset, handlerUsersList, handlerAgg,
    handlerAddFeed,handlerGetFeeds, handlerFollow,
    handlerFollowing, middlewareLoggedIn, 
    handlerUnfollow, handlerBrowse}
 from "./config";

async function main(): Promise<void> {
    const commandRegistry: CommandsRegistry = {};
    registerCommand(commandRegistry, "login", handlerLogin);
    registerCommand(commandRegistry, "register", handlerRegister);
    registerCommand(commandRegistry, "reset", handlerReset);
    registerCommand(commandRegistry, "users", handlerUsersList);
    registerCommand(commandRegistry, "agg", handlerAgg);
    registerCommand(commandRegistry, "addfeed", middlewareLoggedIn(handlerAddFeed));
    registerCommand(commandRegistry, "feeds", handlerGetFeeds);
    registerCommand(commandRegistry, "follow", handlerFollow);
    registerCommand(commandRegistry, "following", handlerFollowing);
    registerCommand(commandRegistry, "browse", handlerBrowse);
    registerCommand(commandRegistry, "unfollow", middlewareLoggedIn(handlerUnfollow));

    const [, , ...cliArgs] = process.argv;
    try{
        if(cliArgs.length === 0) {
            throw new Error("No command provided. Please provide a command to execute.");
        }
        const [command, ...commandArgs] = cliArgs;
        
        await runCommand(commandRegistry, command, ...commandArgs);
    }
    catch (error) {
        console.log(error);
        process.exit(1);
    }
    process.exit(0);
}

main();
